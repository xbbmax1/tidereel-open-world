// 08-main.js — game loop, physics, camera and the living island: tide flips
// re-route the world, vehicles bog/sail/glide by surface, quests complete,
// bells ring. Rendering is layered canvas 2D over the painted ground.

import { WORLD, LANDMARKS, LM, VEHICLES, VEHICLE_HOME, SPECIES, QUESTS, BELLS, WORKSHOPS, UPGRADES } from './01-world-data.js';
import { rng, clamp, lerp, dist, tideAt, passability, findRoute, nearestLandmark, freshSave, serializeSave, parseSave, windAt, windMul, streakBonus } from './02-tide-engine.js';
import { buildWorld, paintGround, biomeAt, heightAt, coastR } from './03-terrain.js';
import { drawDecor, drawHouse, drawLamp, drawLandmark, drawCat, drawVehicle, drawNPC, drawSpecies, shadow } from './04-sprites.js';
import { questById, objectivePoint, vexProgress, raceVerdict, bellsRestored, finaleReady, BELL_COST } from './05-quests.js';
import { initAudio, toggleMute, setNightMix, sfx, engine } from './06-audio.js';
import * as HUD from './07-hud.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shotMode = params.get('shot');
const world = buildWorld(seed);
const ground = paintGround(world, seed);
const rand = rng(seed * 31 + 5);

const G = {
  W: 1280, H: 800, time: 0, screen: 'title', overlay: null, mouse: { x: 0, y: 0 },
  clickZones: [], ground, world, save: freshSave(), hasSave: false, muted: false,
  tide: tideAt(20), tideT: 20, activeQuest: null, questStage: 'pickup', raceTimer: 0,
  vexProgress: 0, vexPos: null, routePts: [], waypoint: null, banner: null, toast: null,
  dialogue: null, prompt: null, photoCard: null, nearestId: 'harbor', statsPanel: false,
};
const player = { x: 1080, y: 2640, vx: 0, vy: 0, angle: -0.4, speed: 0, vehicle: null,
                 health: 100, stamina: 100, fuel: 100, anim: 0, alt: 0 };
G.player = player;
const vehicles = VEHICLES.map(v => ({ ...v, x: VEHICLE_HOME[v.id][0], y: VEHICLE_HOME[v.id][1],
                                      angle: rand() * 6.28, damage: 0, fuel: 100 }));
const NPC_COLORS = ['#c65d4e','#4e7fa8','#7a9e5f','#e0a458','#9e5f8a','#5f8a8a','#b3541e','#6b7f8c'];
const npcs = LANDMARKS.map((l, i) => ({ home: l, name: l.npc, x: l.x + 60, y: l.y + 46,
  tx: l.x + 60, ty: l.y + 46, color: NPC_COLORS[i % NPC_COLORS.length], anim: rand() * 9, wait: rand() * 3 }));
const speciesPos = SPECIES.map(sp => ({ sp, x: LM[sp.home].x + sp.dx, y: LM[sp.home].y + sp.dy }));
const pickups = [];
for (let i = 0; i < 64; i++) {
  const x = 400 + rand() * 4400, y = 350 + rand() * 3100;
  if (coastR(x, y) > 0.96 || world.riverDist(x, y) < 70) continue;
  pickups.push({ kind: i % 9 === 0 ? 'kit' : i % 5 === 0 ? 'fuel' : 'shell', x, y, taken: 0 });
}
const clouds = Array.from({ length: 16 }, () => ({ x: rand() * WORLD.w, y: rand() * WORLD.h, s: 0.7 + rand() * 1.3, v: 12 + rand() * 16 }));
const birds = Array.from({ length: 3 }, (_, i) => ({ cx: 1200 + i * 1500, cy: 900 + i * 800, r: 260 + i * 90, ph: rand() * 9 }));
const cam = { x: 980, y: 2720, zoom: 0.78, shake: 0 };
let keys = {}, lastPhase = 'day', routeTimer = 0, saveTimer = 0, rainT = -40, dialogueQueue = [];

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  G.W = innerWidth; G.H = innerHeight;
  canvas.width = G.W * dpr; canvas.height = G.H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();

try { const s = parseSave(localStorage.getItem('tidereel-save-v1')); if (s) { G.save = s; G.hasSave = true; } } catch {}
function persist() {
  G.save.pos = [Math.round(player.x), Math.round(player.y)];
  G.save.tideT = Math.round(G.tideT);
  try { localStorage.setItem('tidereel-save-v1', serializeSave(G.save)); G.hasSave = true; } catch {}
}
function banner(title, sub, life = 3.8) { G.banner = { title, sub, at: G.time, life }; }
function toast(text) { G.toast = { text, at: G.time }; }
function say(name, line, icon = '💬', color = '#147d78', then = null) {
  dialogueQueue.push({ name, line, icon, color, then });
  if (!G.dialogue) nextDialogue();
}
function nextDialogue() {
  G.dialogue = dialogueQueue.shift() || null;
  if (!G.dialogue) return;
  const cb = G.dialogue.then; G.dialogue.then = null;
  if (cb) G.dialogue.onClose = cb;
}

// ---- Quests ------------------------------------------------------------------
function trackQuest(id, silent = false) {
  const q = questById(id); if (!q) return;
  G.activeQuest = q;
  G.questStage = (q.type === 'photo' && dist(player.x, player.y, LM[q.to].x, LM[q.to].y) < 260) ? 'deliver' : 'pickup';
  G.raceTimer = 0; G.vexProgress = 0; routeTimer = 0;
  if (!silent) toast(`◎ Tracking: ${q.title}`);
}
function completeQuest(q, extraLine = '') {
  if (!G.save.questsDone.includes(q.id)) G.save.questsDone.push(q.id);
  G.save.streak = (G.save.streak || 0) + 1;
  G.save.bestStreak = Math.max(G.save.bestStreak || 0, G.save.streak);
  const bonus = streakBonus(G.save.streak);
  G.save.shells += q.reward + bonus;
  banner('✉ QUEST COMPLETE', `${q.title} · +${q.reward} 🐚${bonus ? ` · streak ×${G.save.streak} +${bonus} 🐚` : ''} ${extraLine}`, 3.4);
  sfx.fanfare();
  G.activeQuest = null;
  const nextStory = QUESTS.find(s => s.type === 'story' && !G.save.questsDone.includes(s.id));
  if (nextStory && q.type === 'story') setTimeout(() => trackQuest(nextStory.id, true), 600);
  persist();
}
function questArrival() {
  const q = G.activeQuest; if (!q) return;
  const pt = objectivePoint(q, G.questStage);
  if (dist(player.x, player.y, pt.x, pt.y) > 118) return;
  if (G.questStage === 'pickup') {
    G.questStage = 'deliver'; routeTimer = 0;
    if (q.type === 'story') say(LM[q.from].npc, q.give, '✉', '#c65d4e');
    else if (q.type === 'race') { G.raceTimer = 0; banner('🏁 GO!', q.flavour, 2.6); sfx.bell(); }
    else toast(`📷 Viewpoint reached — press F to photograph ${q.subject}`);
  } else if (q.type === 'story') {
    say(LM[q.to].npc, q.done, '💌', '#7a9e5f', () => completeQuest(q));
    G.activeQuest = null; // reward lands when the dialogue closes
    G.pendingQuest = q;
  } else if (q.type === 'race') {
    const verdict = raceVerdict(G.raceTimer, q.par, G.vexProgress >= 1);
    if (verdict.win) completeQuest(q, `· ${verdict.label}`);
    else { G.save.streak = 0; banner('🏁 VEX WINS', verdict.label, 3.4); G.activeQuest = null; }
  }
}
function takePhoto() {
  const q = G.activeQuest;
  const near = nearestLandmark(player.x, player.y);
  // Capture the actual rendered frame as the photo card.
  const img = document.createElement('canvas'); img.width = 440; img.height = 250;
  const ig = img.getContext('2d');
  ig.drawImage(canvas, canvas.width * 0.22, canvas.height * 0.14, canvas.width * 0.56, canvas.height * 0.56, 0, 0, 440, 250);
  sfx.shutter();
  G.save.photos++;
  if (q && q.type === 'photo' && G.questStage === 'deliver' && dist(player.x, player.y, LM[q.to].x, LM[q.to].y) < 240) {
    G.photoCard = { img, title: q.title, caption: `${LM[q.to].name} · +${q.reward} 🐚`, at: G.time };
    completeQuest(q);
  } else {
    G.photoCard = { img, title: near.name, caption: 'A postcard for the satchel.', at: G.time };
    toast('📷 Photo saved to the satchel');
  }
}

// ---- Interaction ---------------------------------------------------------------
function interact() {
  initAudio();
  if (G.dialogue) {
    const cb = G.dialogue.onClose; G.dialogue = null;
    if (dialogueQueue.length) nextDialogue();
    if (cb) cb();
    else if (G.pendingQuest) { const q = G.pendingQuest; G.pendingQuest = null; completeQuest(q); }
    return;
  }
  if (player.vehicle) { // step out
    const v = vehicles.find(v => v.id === player.vehicle);
    v.x = player.x; v.y = player.y; v.angle = player.angle; v.fuel = player.fuel;
    player.x += Math.cos(player.angle + Math.PI / 2) * 56;
    player.y += Math.sin(player.angle + Math.PI / 2) * 56;
    player.vehicle = null; player.vx = player.vy = 0;
    toast('🐾 On paw again');
    return;
  }
  const nearVeh = vehicles.filter(v => dist(player.x, player.y, v.x, v.y) < 84)
                          .sort((a, b) => dist(player.x, player.y, a.x, a.y) - dist(player.x, player.y, b.x, b.y))[0];
  if (nearVeh) {
    if (nearVeh.id === 'glider' && heightAt(player.x, player.y) < 0.3 &&
        !LANDMARKS.some(l => dist(player.x, player.y, l.x, l.y) < 300 && heightAt(l.x, l.y) > 0.3)) {
      toast('🦋 The moth glider needs a high launch — a summit, hill or tower');
      return;
    }
    player.vehicle = nearVeh.id; player.x = nearVeh.x; player.y = nearVeh.y;
    player.angle = nearVeh.angle; player.fuel = nearVeh.fuel; player.alt = nearVeh.id === 'glider' ? 1 : 0;
    toast(`${nearVeh.icon} ${nearVeh.name} — ${nearVeh.blurb}`);
    if (nearVeh.id === 'bike') sfx.bikeBell();
    return;
  }
  const near = nearestLandmark(player.x, player.y);
  const nd = dist(player.x, player.y, near.x, near.y);
  if (nd < 190 && near.id === 'belltower' && finaleReady(G.save) && !G.save.ending) {
    G.overlay = 'endingChoice'; sfx.bell(true); return;
  }
  if (nd < 190 && BELLS.includes(near.id) && !G.save.bells.includes(near.id)) {
    if (G.save.shells >= BELL_COST) {
      G.save.shells -= BELL_COST; G.save.bells.push(near.id);
      banner('🔔 TIDE BELL RESTORED', `${near.name} · ${bellsRestored(G.save)}/6 — the water remembers`, 4);
      sfx.bell(true); persist();
      if (finaleReady(G.save)) setTimeout(() => banner('🔔 THE GREAT BELL AWAITS', 'Return to the Great Tide Bell and choose your ending', 5), 4200);
    } else toast(`🔔 Restoring this bell costs ${BELL_COST} 🐚 — deliver more letters!`);
    return;
  }
  if (nd < 200 && WORKSHOPS.includes(near.id)) {
    G.overlay = 'workshop'; player.fuel = 100; player.health = Math.min(100, player.health + 40);
    for (const v of vehicles) { v.damage = 0; v.fuel = 100; }
    toast('🔧 Repaired & refuelled, free of charge');
    return;
  }
  const npc = npcs.find(n => dist(player.x, player.y, n.x, n.y) < 92);
  if (npc) {
    const l = npc.home;
    const q = G.activeQuest;
    if (q && G.questStage === 'pickup' && q.from === l.id) questArrival();
    else say(npc.name, `${l.blurb} ${G.tide.flood > 0.55 ? 'Mind the flooded roads, courier — sail them or wait for dawn.' : 'Roads are dry. Fine day for a delivery.'}`,
             l.icon, npc.color);
    return;
  }
  toast('Nothing here but scenery. Lovely scenery, though.');
}
function computePrompt() {
  if (G.screen !== 'play' || G.overlay || G.dialogue) return null;
  if (player.vehicle) return `E — step out of the ${vehicles.find(v => v.id === player.vehicle).name}`;
  const v = vehicles.find(v => dist(player.x, player.y, v.x, v.y) < 84);
  if (v) return `E — ride the ${v.name}`;
  const near = nearestLandmark(player.x, player.y);
  const nd = dist(player.x, player.y, near.x, near.y);
  if (nd < 190 && near.id === 'belltower' && finaleReady(G.save) && !G.save.ending) return 'E — face the Great Bell 🔔';
  if (nd < 190 && BELLS.includes(near.id) && !G.save.bells.includes(near.id)) return `E — restore the tide bell (${BELL_COST} 🐚)`;
  if (nd < 200 && WORKSHOPS.includes(near.id)) return 'E — workshop: upgrades, repairs, fuel';
  const npc = npcs.find(n => dist(player.x, player.y, n.x, n.y) < 92);
  if (npc) return `E — talk to ${npc.name}`;
  if (G.activeQuest?.type === 'photo' && G.questStage === 'deliver' &&
      dist(player.x, player.y, LM[G.activeQuest.to].x, LM[G.activeQuest.to].y) < 240) return 'F — take the photograph 📷';
  return null;
}

// ---- Route line ------------------------------------------------------------------
function computeRoute() {
  G.routePts = [];
  const target = G.activeQuest ? objectivePoint(G.activeQuest, G.questStage)
               : G.waypoint ? { x: G.waypoint.x, y: G.waypoint.y } : null;
  if (!target) return;
  const fromL = nearestLandmark(player.x, player.y), toL = nearestLandmark(target.x, target.y);
  const mover = player.vehicle || 'foot';
  const route = findRoute(fromL.id, toL.id, mover === 'glider' ? 'glider' : mover, G.tide.flood);
  const pts = [[player.x, player.y]];
  if (route && route.path.length > 1) {
    for (let i = 0; i < route.path.length - 1; i++) {
      const a = route.path[i], b = route.path[i + 1];
      const road = world.roads.find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a));
      if (road) {
        const seg = road.a === a ? road.pts : [...road.pts].reverse();
        for (let k = 2; k < seg.length; k += 2) pts.push(seg[k]);
      } else pts.push([LM[b].x, LM[b].y]);
    }
  }
  pts.push([target.x, target.y]);
  G.routePts = pts;
}
function routePointAt(frac) {
  const pts = G.routePts; if (pts.length < 2) return null;
  let total = 0; const lens = [];
  for (let i = 0; i < pts.length - 1; i++) { const l = dist(...pts[i], ...pts[i + 1]); lens.push(l); total += l; }
  let want = total * frac;
  for (let i = 0; i < lens.length; i++) {
    if (want <= lens[i]) { const t = lens[i] ? want / lens[i] : 0;
      return [lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t),
              Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])]; }
    want -= lens[i];
  }
  return [...pts[pts.length - 1], 0];
}

// ---- Update ----------------------------------------------------------------------
const held = (...codes) => codes.some(c => keys[c]);
function update(dt) {
  G.time += dt;
  if (G.screen === 'title') { // slow pan over the harbor behind the title
    cam.x = 1150 + Math.sin(G.time * 0.05) * 420; cam.y = 2680 + Math.cos(G.time * 0.04) * 160;
    cam.zoom = 0.66; G.tideT += dt * 0.4; G.tide = tideAt(G.tideT);
    return;
  }
  G.save.playtime += dt;
  G.tideT += dt; G.tide = tideAt(G.tideT);
  setNightMix(G.tide.flood);
  if (G.tide.phase !== lastPhase) {
    if (G.tide.phase === 'dusk') { banner('🌇 TIDE RISING', 'The bell rings — roads will drown at nightfall', 4); sfx.bell(); }
    if (G.tide.phase === 'night') { banner('🌙 TIDE IN', 'Every road is a river now. Sail, or take the dry riverbeds', 4.4); sfx.bell(true); }
    if (G.tide.phase === 'dawn') { banner('🌅 TIDE DRAINING', 'Canals become roads again', 3.6); sfx.bell(); }
    if (G.tide.phase === 'day') { banner('☀ ROADS DRY', 'Wheels roll, boats wait. Another courier day', 3.6); sfx.bell(); }
    lastPhase = G.tide.phase; routeTimer = 0;
  }
  routeTimer -= dt;
  if (routeTimer <= 0) { computeRoute(); routeTimer = 1.2; }
  G.nearestId = nearestLandmark(player.x, player.y).id;
  G.prompt = computePrompt();
  { // First-visit discovery: the island pays you to notice it.
    const near = LM[G.nearestId];
    if (!G.save.discovered.includes(near.id) && dist(player.x, player.y, near.x, near.y) < 210) {
      G.save.discovered.push(near.id); G.save.shells += 10;
      toast(`🧭 Discovered ${near.name} · +10 🐚 (${G.save.discovered.length}/14)`);
      sfx.chime(); persist();
    }
  }

  // Movement.
  const surface = world.surfaceAt(player.x, player.y);
  const mover = player.vehicle || 'foot';
  const surfMul = passability(surface, mover, G.tide.flood);
  const boost = held('ShiftLeft', 'ShiftRight');
  if (!G.overlay && !G.dialogue) {
    if (mover === 'foot') {
      let dx = (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0);
      let dy = (held('KeyS', 'ArrowDown') ? 1 : 0) - (held('KeyW', 'ArrowUp') ? 1 : 0);
      const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const running = boost && player.stamina > 1 && (dx || dy);
      const top = (running ? 272 : 178) * surfMul;
      player.vx = lerp(player.vx, dx * top, 1 - Math.exp(-dt * 7));
      player.vy = lerp(player.vy, dy * top, 1 - Math.exp(-dt * 7));
      if (dx || dy) player.angle = Math.atan2(dy, dx);
      player.stamina = clamp(player.stamina + (running ? -dt * 16 : dt * 13), 0, 100);
    } else {
      const v = vehicles.find(v => v.id === mover);
      const up = v.id === 'engine' ? 0 : 0; void up;
      const upgradeMul = mover === 'boat' ? 1 + G.save.upgrades.sails * 0.14
                       : mover === 'glider' ? 1 : 1 + G.save.upgrades.engine * 0.12;
      let top = v.top * upgradeMul * surfMul * windMul(mover, player.angle, windAt(G.tideT));
      if (player.fuel <= 0 && mover !== 'bike' && mover !== 'glider') top *= 0.28;
      if (v.damage > 0.6) top *= 0.65;
      const fwd = Math.hypot(player.vx, player.vy) * Math.sign(player.vx * Math.cos(player.angle) + player.vy * Math.sin(player.angle) || 1);
      const steer = (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0);
      const turnRate = mover === 'glider' ? 1.15 : mover === 'boat' ? 1.25 : 2.1;
      player.angle += steer * turnRate * dt * clamp(Math.abs(fwd) / 160, mover === 'glider' ? 1 : 0.25, 1) * (fwd < -10 ? -1 : 1);
      let throttle = 0;
      if (held('KeyW', 'ArrowUp')) throttle = 1;
      if (held('KeyS', 'ArrowDown')) throttle = -0.55;
      if (mover === 'glider') {
        throttle = 0.55; // a moth glider always glides; stamina is the clock
        player.stamina -= dt * (100 / (26 + G.save.upgrades.wings * 8));
        if (player.stamina <= 0 || held('Space')) {
          player.vehicle = null; player.alt = 0;
          const gv = vehicles.find(v => v.id === 'glider');
          gv.x = player.x; gv.y = player.y; gv.angle = player.angle;
          toast('🦋 Touchdown. The moth needs a rest (and a hill).');
          sfx.splash();
        }
      }
      const accel = v.accel * (boost && player.fuel > 0 ? 1.45 : 1);
      player.vx += Math.cos(player.angle) * throttle * accel * dt;
      player.vy += Math.sin(player.angle) * throttle * accel * dt;
      // Grip: kill sideways slide by vehicle character (buggy drifts, bike rails).
      const fx = Math.cos(player.angle), fy = Math.sin(player.angle);
      const vf = player.vx * fx + player.vy * fy;
      const vlx = player.vx - vf * fx, vly = player.vy - vf * fy;
      const gripK = Math.exp(-dt * v.grip * (held('Space') ? 0.35 : 1));
      player.vx = vf * fx + vlx * gripK; player.vy = vf * fy + vly * gripK;
      const drag = held('Space') && mover !== 'glider' ? 2.6 : 0.55;
      player.vx *= Math.exp(-dt * drag); player.vy *= Math.exp(-dt * drag);
      const sp = Math.hypot(player.vx, player.vy);
      const cap = Math.max(top, mover === 'glider' ? 300 : 0);
      if (sp > cap && throttle >= 0) { player.vx *= cap / sp; player.vy *= cap / sp; }
      if (throttle !== 0 && mover !== 'bike' && mover !== 'glider')
        player.fuel = clamp(player.fuel - dt * (boost ? 2.6 : 1.5), 0, 100);
      if (mover === 'bike') player.stamina = clamp(player.stamina + dt * 6, 0, 100);
      engine(clamp(sp / 480, 0, 1), mover === 'buggy' || mover === 'boat');
    }
  } else { player.vx *= Math.exp(-dt * 3); player.vy *= Math.exp(-dt * 3); engine(0, false); }

  const prevX = player.x, prevY = player.y;
  player.x = clamp(player.x + player.vx * dt, 60, WORLD.w - 60);
  player.y = clamp(player.y + player.vy * dt, 60, WORLD.h - 60);
  player.speed = Math.hypot(player.vx, player.vy);
  player.anim += dt * (2 + player.speed / 46);
  // Coast & beaching: land vehicles stop at the waterline, boats stop at land.
  const newSurface = world.surfaceAt(player.x, player.y);
  if (mover !== 'glider' && mover !== 'foot') {
    const blocked = (mover === 'boat' && (newSurface === 'land' || newSurface === 'steep' || newSurface === 'sand') && G.tide.flood < 0.9)
                 || (mover !== 'boat' && newSurface === 'sea');
    if (blocked) { player.x = prevX; player.y = prevY; player.vx *= 0.4; player.vy *= 0.4;
      if (player.speed > 130) { sfx.thud(); cam.shake = 5; } }
  }
  // Collisions with trees/rocks/houses (not while gliding or boating).
  if (mover !== 'glider' && mover !== 'boat') {
    for (const d of world.decor) {
      if (Math.abs(d.x - player.x) > 60 || Math.abs(d.y - player.y) > 60) continue;
      if (!['pine', 'tree', 'plum', 'rock', 'block'].includes(d.kind)) continue;
      const dd = dist(player.x, player.y, d.x, d.y - 6);
      if (dd < 30 * d.s) {
        const push = (30 * d.s - dd) || 1;
        player.x += (player.x - d.x) / (dd || 1) * push;
        player.y += (player.y - (d.y - 6)) / (dd || 1) * push;
        if (player.speed > 240 && player.vehicle) {
          const v = vehicles.find(v => v.id === player.vehicle);
          v.damage = clamp(v.damage + 0.22, 0, 1);
          player.health = clamp(player.health - 6, 5, 100);
          cam.shake = 7; sfx.thud();
          toast(v.damage > 0.6 ? '💨 Smoking! Press R for a repair kit or visit a workshop' : '💥 Crunch. The island is solid.');
          player.vx *= 0.35; player.vy *= 0.35;
        } else { player.vx *= 0.6; player.vy *= 0.6; }
      }
    }
  }
  if (surface === 'sea' || (surface === 'river' && G.tide.flood < 0.4)) {
    if (mover === 'foot' && player.speed > 60 && Math.random() < dt * 2) sfx.splash();
  }
  // Springs heal; health slowly returns.
  if (dist(player.x, player.y, LM.springs.x, LM.springs.y) < 170)
    player.health = clamp(player.health + dt * 9, 0, 100);
  else player.health = clamp(player.health + dt * 0.7, 0, 100);

  // NPCs amble around home.
  for (const n of npcs) {
    n.anim += dt;
    if (dist(n.x, n.y, n.tx, n.ty) < 8) {
      n.wait -= dt;
      if (n.wait <= 0) { const a = rand() * 6.28, r = 40 + rand() * 110;
        n.tx = n.home.x + Math.cos(a) * r; n.ty = n.home.y + Math.sin(a) * r * 0.8; n.wait = 2 + rand() * 4; }
    } else {
      const a = Math.atan2(n.ty - n.y, n.tx - n.x);
      n.x += Math.cos(a) * 34 * dt; n.y += Math.sin(a) * 34 * dt;
    }
  }
  // Species spotting, pickups.
  for (const { sp, x, y } of speciesPos) {
    if (!G.save.codex.includes(sp.id) && dist(player.x, player.y, x, y) < 105) {
      G.save.codex.push(sp.id);
      toast(`🦋 Codex: ${sp.name} — ${sp.note} (${G.save.codex.length}/24)`);
      sfx.chime(); persist();
    }
  }
  for (const p of pickups) {
    if (p.taken > G.time) continue;
    if (dist(player.x, player.y, p.x, p.y) < 52) {
      p.taken = G.time + 150;
      if (p.kind === 'shell') { G.save.shells += 6; toast('🐚 +6 shells'); }
      if (p.kind === 'fuel') { player.fuel = 100; toast('⛽ Fuel full'); }
      if (p.kind === 'kit') { G.save.kits++; toast('🔧 +1 repair kit (R)'); }
      sfx.pickup();
    }
  }
  // Race clock + Vex.
  if (G.activeQuest?.type === 'race' && G.questStage === 'deliver') {
    G.raceTimer += dt;
    G.vexProgress = vexProgress(G.raceTimer, G.activeQuest.par, G.tide.flood);
    G.vexPos = routePointAt(G.vexProgress);
  } else G.vexPos = null;
  questArrival();
  // Ambient life.
  for (const c of clouds) { c.x += c.v * dt; if (c.x > WORLD.w + 400) c.x = -400; }
  rainT -= dt; if (rainT < -70) rainT = 24;
  // Camera: follow with lookahead, shake decays.
  const look = clamp(player.speed / 9, 0, 60);
  const tx = player.x + Math.cos(player.angle) * look, ty = player.y + Math.sin(player.angle) * look;
  cam.x = lerp(cam.x, tx, 1 - Math.exp(-dt * 3.4));
  cam.y = lerp(cam.y, ty, 1 - Math.exp(-dt * 3.4));
  cam.shake = Math.max(0, cam.shake - dt * 22);
  saveTimer -= dt;
  if (saveTimer <= 0) { persist(); saveTimer = 12; }
}

// ---- Render ------------------------------------------------------------------------
function nightAmt() {
  const t = G.tide.t;
  if (t < 90) return 0;
  if (t < 120) return (t - 90) / 30 * 0.85;
  if (t < 210) return 1;
  return 1 - (t - 210) / 30 * 0.75;
}
function render() {
  G.clickZones = [];
  const { W, H } = G;
  const zoom = cam.zoom;
  const shX = (rand() - 0.5) * cam.shake, shY = (rand() - 0.5) * cam.shake;
  const vx = cam.x - W / 2 / zoom, vy = cam.y - H / 2 / zoom;
  const vw = W / zoom, vh = H / zoom;
  g.fillStyle = '#1d5a80'; g.fillRect(0, 0, W, H);
  g.save();
  g.translate(W / 2 + shX, H / 2 + shY); g.scale(zoom, zoom); g.translate(-cam.x, -cam.y);
  // Painted ground (0.4 scale canvas covers the world).
  g.drawImage(ground, 0, 0, WORLD.w, WORLD.h);
  const flood = G.tide.flood, night = nightAmt();
  // Flooded roads become canals; dry riverbeds become pale highways.
  if (flood > 0.03) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const road of world.roads) {
      g.strokeStyle = `rgba(52,138,190,${0.78 * flood})`; g.lineWidth = 62;
      g.beginPath(); road.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
      g.strokeStyle = `rgba(140,210,240,${0.5 * flood})`; g.lineWidth = 30;
      g.beginPath(); road.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    }
    g.setLineDash([34, 46]); g.lineDashOffset = -G.time * 46;
    g.strokeStyle = `rgba(235,250,255,${0.65 * flood})`; g.lineWidth = 4;
    for (const road of world.roads) {
      g.beginPath(); road.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    }
    g.setLineDash([]);
    for (const river of world.rivers) {
      g.strokeStyle = `rgba(226,204,158,${0.85 * flood})`; g.lineWidth = 66;
      g.beginPath(); river.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
      g.strokeStyle = `rgba(196,170,120,${0.7 * flood})`; g.lineWidth = 30;
      g.beginPath(); river.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    }
  }
  // Animated water sparkle on sea/rivers (day) and canals (night).
  g.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 70; i++) {
    const x = vx + ((i * 613 + Math.floor(G.time * 2) * 37) % Math.max(1, vw));
    const y = vy + ((i * 389) % Math.max(1, vh));
    const s = world.surfaceAt(x, y);
    if (s === 'sea' || s === 'river' || (s === 'road' && flood > 0.5)) {
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(G.time * 2.4 + i));
      g.globalAlpha = 0.35 * tw;
      g.beginPath(); g.ellipse(x, y, 9, 2.6, 0, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1;
  // Route line in the world + objective beam.
  if (G.screen === 'play' && G.routePts.length > 1) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,246,224,0.9)'; g.lineWidth = 13;
    g.beginPath(); G.routePts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    g.strokeStyle = '#ff5a3c'; g.lineWidth = 7; g.setLineDash([4, 18]);
    g.lineDashOffset = -G.time * 44;
    g.beginPath(); G.routePts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    g.setLineDash([]);
    // Direction chevrons so the route reads at thumbnail size.
    for (let i = 1; i < G.routePts.length; i++) {
      const [x1, y1] = G.routePts[i - 1], [x2, y2] = G.routePts[i];
      const seg = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1);
      for (let d = 90; d < seg; d += 170) {
        const cx = x1 + Math.cos(a) * d, cy = y1 + Math.sin(a) * d;
        g.save(); g.translate(cx, cy); g.rotate(a);
        g.fillStyle = '#ff5a3c'; g.strokeStyle = '#fff6e0'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(17, 0); g.lineTo(-11, -12); g.lineTo(-5, 0); g.lineTo(-11, 12); g.closePath();
        g.fill(); g.stroke(); g.restore();
      }
    }
  }
  if (G.screen === 'play' && G.activeQuest) {
    const pt = objectivePoint(G.activeQuest, G.questStage);
    const beam = g.createLinearGradient(pt.x, pt.y - 330, pt.x, pt.y);
    beam.addColorStop(0, 'rgba(255,150,80,0)'); beam.addColorStop(1, 'rgba(255,150,80,0.4)');
    g.fillStyle = beam; g.fillRect(pt.x - 17, pt.y - 330, 34, 330);
    g.strokeStyle = '#ff5a3c'; g.lineWidth = 4;
    g.beginPath(); g.arc(pt.x, pt.y, 30 + Math.sin(G.time * 4) * 6, 0, 7); g.stroke();
    HUD.text(g, '◎', pt.x, pt.y - 338 + Math.sin(G.time * 3) * 8, 40, '#ff5a3c', true, 'center');
  }
  if (G.waypoint) HUD.text(g, '⚑', G.waypoint.x, G.waypoint.y - 8 + Math.sin(G.time * 3) * 5, 40, '#147d78', true, 'center');
  // Pickups bob and glint.
  for (const p of pickups) {
    if (p.taken > G.time || p.x < vx - 60 || p.x > vx + vw + 60 || p.y < vy - 60 || p.y > vy + vh + 60) continue;
    const bob = Math.sin(G.time * 3 + p.x) * 4;
    shadow(g, p.x, p.y + 8, 13, 5, 0.2);
    HUD.text(g, p.kind === 'shell' ? '🐚' : p.kind === 'fuel' ? '⛽' : '🔧', p.x, p.y + bob, 26, '#fff', false, 'center');
  }
  // Y-sorted living layer.
  const drawList = [];
  for (const d of world.decor) if (d.x > vx - 90 && d.x < vx + vw + 90 && d.y > vy - 130 && d.y < vy + vh + 90)
    drawList.push({ y: d.y, fn: () => drawDecor(g, d, G.time, night) });
  for (const h of world.houses) if (h.x > vx - 120 && h.x < vx + vw + 120 && h.y > vy - 160 && h.y < vy + vh + 90)
    drawList.push({ y: h.y, fn: () => drawHouse(g, h, night) });
  for (const l of LANDMARKS) if (l.x > vx - 320 && l.x < vx + vw + 320 && l.y > vy - 420 && l.y < vy + vh + 220)
    drawList.push({ y: l.y + 6, fn: () => drawLandmark(g, l, G.time, night, G.save.bells.includes(l.id)) });
  for (const l of world.lamps) if (l.x > vx - 90 && l.x < vx + vw + 90 && l.y > vy - 90 && l.y < vy + vh + 90)
    drawList.push({ y: l.y, fn: () => drawLamp(g, l, night) });
  for (const { sp, x, y } of speciesPos) if (x > vx - 90 && x < vx + vw + 90 && y > vy - 90 && y < vy + vh + 90)
    drawList.push({ y, fn: () => drawSpecies(g, sp, x, y, G.time, G.save.codex.includes(sp.id)) });
  for (const n of npcs) if (n.x > vx - 90 && n.x < vx + vw + 90 && n.y > vy - 120 && n.y < vy + vh + 90)
    drawList.push({ y: n.y, fn: () => {
      drawNPC(g, n.x, n.y, n.color, n.anim, dist(n.x, n.y, n.tx, n.ty) > 8);
      if (dist(player.x, player.y, n.x, n.y) < 330) {
        g.font = '700 15px system-ui, sans-serif';
        const w = g.measureText(n.name).width + 20;
        HUD.panel(g, n.x - w / 2, n.y - 96, w, 26, 13, 'rgba(253,246,228,0.92)');
        HUD.text(g, n.name, n.x, n.y - 78, 15, HUD.INK, true, 'center');
      }
    } });
  for (const v of vehicles) {
    if (player.vehicle === v.id) continue;
    if (v.x < vx - 140 || v.x > vx + vw + 140 || v.y < vy - 160 || v.y > vy + vh + 140) continue;
    drawList.push({ y: v.y, fn: () => {
      drawVehicle(g, v.id, v.x, v.y, v.angle, G.time, { damage: v.damage, night, scale: 1.18 });
      if (dist(player.x, player.y, v.x, v.y) < 340)
        HUD.text(g, `${v.icon} ${v.name}`, v.x, v.y - 58, 16, '#fff6e0', true, 'center');
    } });
  }
  // Vex, racing the same route in her red buggy.
  if (G.activeQuest?.type === 'race' && G.questStage === 'deliver') {
    const vp = routePointAt(G.vexProgress);
    if (vp) drawList.push({ y: vp[1], fn: () => {
      g.strokeStyle = '#ff5a3c'; g.lineWidth = 5;
      g.beginPath(); g.ellipse(vp[0], vp[1] + 16, 58, 22, 0, 0, 7); g.stroke();
      drawVehicle(g, 'buggy', vp[0], vp[1], vp[2], G.time, { cat: true, night, scale: 1.35 });
      HUD.panel(g, vp[0] - 52, vp[1] - 104, 104, 32, 16, 'rgba(192,57,43,0.92)');
      HUD.text(g, '🏁 VEX', vp[0], vp[1] - 81, 18, '#ffffff', true, 'center');
    } });
  }
  if (G.screen === 'play') drawList.push({ y: player.y + (player.vehicle === 'glider' ? 400 : 0), fn: () => {
    const surf = world.surfaceAt(player.x, player.y);
    const pulse = 1 + Math.sin(G.time * 4) * 0.07;
    g.strokeStyle = '#ffffff'; g.lineWidth = 7;
    g.beginPath(); g.ellipse(player.x, player.y + 20, 66 * pulse, 25 * pulse, 0, 0, 7); g.stroke();
    g.strokeStyle = '#147d78'; g.lineWidth = 4;
    g.beginPath(); g.ellipse(player.x, player.y + 20, 66 * pulse, 25 * pulse, 0, 0, 7); g.stroke();
    if (player.vehicle) {
      const v = vehicles.find(v => v.id === player.vehicle);
      const lift = player.vehicle === 'glider' ? 46 : 0;
      drawVehicle(g, player.vehicle, player.x, player.y - lift, player.angle, player.anim,
                  { cat: true, damage: v.damage, night, alt: lift, scale: player.vehicle === 'glider' ? 1.65 : 1.48 });
    } else {
      drawCat(g, player.x, player.y, player.angle, player.anim,
              { speed: clamp(player.speed / 270, 0, 1), swim: surf === 'sea' || (surf === 'river' && flood < 0.4), scale: 1.45 });
    }
    HUD.panel(g, player.x - 44, player.y - 118, 88, 30, 15, 'rgba(20,125,120,0.94)');
    HUD.text(g, '▼ YOU', player.x, player.y - 96, 17, '#ffffff', true, 'center');
  } });
  drawList.sort((a, b) => a.y - b.y).forEach(d => d.fn());
  // Landmark name plates.
  for (const l of LANDMARKS) {
    if (dist(cam.x, cam.y, l.x, l.y) > 1250) continue;
    g.font = '700 19px Georgia, serif';
    const label = `${l.icon} ${l.name}`;
    const w = g.measureText(label).width + 30;
    const ly = l.y - (l.id === 'lighthouse' ? 292 : l.id === 'belltower' ? 248 : 196);
    HUD.panel(g, l.x - w / 2, ly, w, 34, 17, 'rgba(253,246,228,0.92)');
    HUD.text(g, label, l.x, ly + 24, 19, HUD.INK, true, 'center', 'Georgia, serif');
  }
  // Lighthouse beam sweeps the flooded coast at night.
  if (night > 0.25) {
    const lx = LM.lighthouse.x, ly = LM.lighthouse.y - 203;
    const ang = G.time * 0.45;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const off of [0, Math.PI]) {
      const grad = g.createRadialGradient(lx, ly, 10, lx, ly, 980);
      grad.addColorStop(0, `rgba(255,236,170,${0.34 * night})`); grad.addColorStop(1, 'rgba(255,236,170,0)');
      g.fillStyle = grad;
      g.beginPath(); g.moveTo(lx, ly);
      g.arc(lx, ly, 980, ang + off - 0.13, ang + off + 0.13); g.closePath(); g.fill();
    }
    g.restore();
  }
  // Cloud shadows, then the clouds themselves.
  for (const c of clouds) {
    if (c.x < vx - 500 || c.x > vx + vw + 500 || c.y < vy - 400 || c.y > vy + vh + 400) continue;
    g.fillStyle = `rgba(30,55,60,${0.13 * (1 - night * 0.7)})`;
    g.beginPath(); g.ellipse(c.x + 90, c.y + 130, 190 * c.s, 62 * c.s, 0, 0, 7); g.fill();
    g.fillStyle = `rgba(255,255,255,${0.30 * (1 - night * 0.55)})`;
    for (const [dx, dy, r] of [[-90, 8, 62], [0, -16, 84], [95, 10, 58], [30, 18, 66]]) {
      g.beginPath(); g.ellipse(c.x + dx * c.s, c.y + dy * c.s, r * c.s, r * 0.52 * c.s, 0, 0, 7); g.fill();
    }
  }
  // Birds by day, fireflies by night.
  if (night < 0.6) for (const b of birds) {
    for (let i = 0; i < 5; i++) {
      const a = G.time * 0.14 + b.ph + i * 0.16;
      const x = b.cx + Math.cos(a) * b.r - i * 34, y = b.cy + Math.sin(a) * b.r * 0.55 + Math.sin(G.time * 3 + i) * 5;
      const flap = Math.sin(G.time * 9 + i * 1.7) * 6;
      g.strokeStyle = 'rgba(50,60,70,0.75)'; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 11, y - flap); g.quadraticCurveTo(x, y + 3, x, y);
      g.quadraticCurveTo(x, y + 3, x + 11, y - flap); g.stroke();
    }
  }
  if (night > 0.4) for (let i = 0; i < 56; i++) {
    const x = vx + ((i * 479 + Math.sin(G.time * 0.7 + i * 2.1) * 60 + vw) % vw);
    const y = vy + ((i * 337 + Math.cos(G.time * 0.5 + i) * 44 + vh) % vh);
    const a = (0.35 + 0.65 * Math.abs(Math.sin(G.time * 1.8 + i * 1.3))) * night;
    g.fillStyle = `rgba(255,240,160,${a})`;
    g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
  }
  g.restore();
  // Colour grading per tide phase + vignette + lantern pool.
  const phase = G.tide.phase;
  if (phase === 'dusk') { g.fillStyle = 'rgba(255,130,60,0.15)'; g.fillRect(0, 0, W, H); }
  if (phase === 'dawn') { g.fillStyle = 'rgba(255,170,170,0.13)'; g.fillRect(0, 0, W, H); }
  if (night > 0.03) {
    g.fillStyle = `rgba(14,30,70,${0.43 * night})`; g.fillRect(0, 0, W, H);
    if (G.screen === 'play') {
      const px = (player.x - cam.x) * zoom + W / 2, py = (player.y - cam.y) * zoom + H / 2;
      const lr = (190 + G.save.upgrades.lantern * 70) * zoom;
      const grad = g.createRadialGradient(px, py, 10, px, py, lr);
      grad.addColorStop(0, `rgba(255,214,140,${0.30 * night})`); grad.addColorStop(1, 'rgba(255,214,140,0)');
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = grad; g.beginPath(); g.arc(px, py, lr, 0, 7); g.fill(); g.restore();
    }
  }
  if (rainT > 0 && G.screen === 'play') { // passing squall
    g.fillStyle = 'rgba(70,90,110,0.16)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(220,240,255,0.55)'; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = (i * 173 + G.time * 620) % (W + 80) - 40;
      const y = (i * 271 + G.time * 980) % (H + 60) - 30;
      g.moveTo(x, y); g.lineTo(x - 7, y + 22);
    }
    g.stroke();
  }
  const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,20,32,0.30)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  // Objective edge arrow.
  if (G.screen === 'play' && G.activeQuest && !G.overlay) {
    const pt = objectivePoint(G.activeQuest, G.questStage);
    const sx = (pt.x - cam.x) * zoom + W / 2, sy = (pt.y - cam.y) * zoom + H / 2;
    if (sx < 0 || sx > W || sy < 0 || sy > H) {
      const cxp = clamp(sx, 56, W - 56), cyp = clamp(sy, 120, H - 150);
      const ang = Math.atan2(sy - H / 2, sx - W / 2);
      g.save(); g.translate(cxp, cyp); g.rotate(ang);
      g.fillStyle = '#ff5a3c'; g.strokeStyle = '#fff'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(24, 0); g.lineTo(-14, -14); g.lineTo(-7, 0); g.lineTo(-14, 14); g.closePath();
      g.fill(); g.stroke(); g.restore();
      HUD.text(g, `${Math.round(dist(player.x, player.y, pt.x, pt.y) / 10)} m`, cxp, cyp + 36, 14, '#fff6e0', true, 'center');
    }
  }
  // Screens & overlays.
  if (G.screen === 'title') HUD.drawTitle(g, G);
  else {
    HUD.drawHUD(g, G);
    HUD.drawBanner(g, G);
    HUD.drawToast(g, G);
    HUD.drawPhotoCard(g, G);
    if (G.statsPanel) drawStatsPanel();
    if (G.dialogue) HUD.drawDialogue(g, G);
    if (G.overlay === 'map') HUD.drawFullMap(g, G);
    if (G.overlay === 'log') HUD.drawQuestLog(g, G);
    if (G.overlay === 'codex') HUD.drawCodex(g, G);
    if (G.overlay === 'help') HUD.drawHelp(g, G);
    if (G.overlay === 'workshop') HUD.drawWorkshop(g, G);
    if (G.overlay === 'endingChoice') HUD.drawEndingChoice(g, G);
    if (G.overlay === 'ending') HUD.drawEnding(g, G);
  }
}
function drawStatsPanel() {
  const { W, save } = G, pw = 330, px = W - pw - 20, py = 252;
  HUD.panel(g, px, py, pw, 332, 16);
  HUD.text(g, '✉ Courier\u2019s Ledger', px + 24, py + 40, 21, HUD.INK, true, 'left', 'Georgia, serif');
  const rows = [
    [`Quests delivered`, `${save.questsDone.length} / 36`],
    [`Species in codex`, `${save.codex.length} / 24`],
    [`Tide bells restored`, `${save.bells.length} / 6 🔔`],
    [`Shells in purse`, `${save.shells} 🐚`],
    [`Photos taken`, `${save.photos} 📷`],
    [`Landmarks`, `14 · vehicles 4 · endings 3`],
  ];
  rows.forEach(([k, v], i) => {
    HUD.text(g, k, px + 24, py + 78 + i * 32, 15, '#5a4a34');
    HUD.text(g, v, px + pw - 24, py + 78 + i * 32, 15.5, HUD.INK, true, 'right');
  });
  HUD.wrap(g, 'All six bells sing. The Great Bell waits at the island\u2019s heart — ring it, sail beyond the map, or keep the light.',
           px + 24, py + 278, pw - 48, 13.5, HUD.TEAL, 18, true);
}

// ---- Input -------------------------------------------------------------------------
addEventListener('keydown', e => {
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  initAudio();
  if (G.screen === 'title') {
    if (e.code === 'Enter' || e.code === 'Space') startGame(G.hasSave);
    return;
  }
  switch (e.code) {
    case 'KeyE': if (!G.overlay) interact(); break;
    case 'KeyF': if (!G.overlay && !G.dialogue) takePhoto(); break;
    case 'KeyM': G.overlay = G.overlay === 'map' ? null : 'map'; break;
    case 'Tab': G.overlay = G.overlay === 'log' ? null : 'log'; break;
    case 'KeyC': G.overlay = G.overlay === 'codex' ? null : 'codex'; break;
    case 'KeyH': G.overlay = G.overlay === 'help' ? null : 'help'; break;
    case 'KeyN': G.muted = toggleMute(); toast(G.muted ? '🔇 Sound off' : '🔊 Sound on'); break;
    case 'KeyR':
      if (player.vehicle && G.save.kits > 0) {
        const v = vehicles.find(v => v.id === player.vehicle);
        if (v.damage > 0) { v.damage = 0; G.save.kits--; toast('🔧 Repaired. Good as new-ish.'); sfx.chime(); }
        else toast('🔧 Nothing to repair');
      } else if (player.vehicle) toast('🔧 No repair kits — workshops sell them for 25 🐚');
      break;
    case 'Escape': G.overlay = null; break;
  }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousemove', e => { G.mouse.x = e.clientX; G.mouse.y = e.clientY; });
addEventListener('wheel', e => {
  if (G.screen !== 'play') return;
  cam.zoom = clamp(cam.zoom * (e.deltaY < 0 ? 1.09 : 0.92), 0.42, 1.25);
}, { passive: true });
addEventListener('click', e => {
  initAudio();
  const zones = [...G.clickZones].reverse();
  for (const z of zones) {
    if (e.clientX < z.x || e.clientX > z.x + z.w || e.clientY < z.y || e.clientY > z.y + z.h) continue;
    handleAction(z, e);
    return;
  }
  if (G.screen === 'play' && !G.overlay && G.dialogue) interact();
});
function handleAction(z, e) {
  switch (z.action) {
    case 'new': G.save = freshSave(); startGame(false); break;
    case 'continue': startGame(true); break;
    case 'help': if (G.screen === 'title') { startGame(G.hasSave); G.overlay = 'help'; } else G.overlay = 'help'; break;
    case 'openMap': G.overlay = 'map'; break;
    case 'closeOverlay': G.overlay = null; break;
    case 'advanceDialogue': interact(); break;
    case 'trackQuest': trackQuest(z.id); G.overlay = null; break;
    case 'mapWaypoint': {
      const wx = (e.clientX - z.mx) / z.mw * WORLD.w, wy = (e.clientY - z.my) / z.mh * WORLD.h;
      G.waypoint = { x: wx, y: wy }; routeTimer = 0;
      toast(`⚑ Waypoint set near ${nearestLandmark(wx, wy).name}`);
      break;
    }
    case 'buyUpgrade': {
      const u = UPGRADES.find(u => u.id === z.id), lvl = G.save.upgrades[z.id];
      if (lvl < u.max && G.save.shells >= u.cost[lvl]) {
        G.save.shells -= u.cost[lvl]; G.save.upgrades[z.id]++;
        toast(`${u.icon} ${u.name} → level ${lvl + 1}`); sfx.chime(); persist();
      }
      break;
    }
    case 'buyKit':
      if (G.save.shells >= 25) { G.save.shells -= 25; G.save.kits++; toast('🔧 +1 repair kit'); sfx.pickup(); persist(); }
      break;
    case 'chooseEnding':
      G.save.ending = z.id; G.overlay = 'ending'; sfx.bell(true); sfx.fanfare(); persist();
      break;
    case 'keepExploring': G.overlay = null; banner('✉ THE ROUTE GOES ON', 'The island still drowns twice a day. So do the letters.', 4); break;
  }
}
function startGame(continuing) {
  G.screen = 'play'; G.overlay = null;
  if (continuing && G.hasSave) {
    player.x = G.save.pos[0]; player.y = G.save.pos[1]; G.tideT = G.save.tideT || 20;
  } else {
    player.x = 1080; player.y = 2640; G.tideT = 20;
    banner('✉ WELCOME TO TIDEREEL', 'Deliver letters. Restore the six tide bells. Mind the flood.', 5);
    say('Postmaster Brine', 'New courier! Roads by day, canals by night — the bell decides. First letter\u2019s for Keeper Wren at the lighthouse. Tab shows your log, M the map.',
        '⚓', '#c65d4e');
  }
  G.tide = tideAt(G.tideT); lastPhase = G.tide.phase;
  cam.x = player.x; cam.y = player.y; cam.zoom = 0.78;
  const nextStory = QUESTS.find(q => q.type === 'story' && !G.save.questsDone.includes(q.id));
  if (nextStory) trackQuest(nextStory.id, true);
  routeTimer = 0; computeRoute();
  document.getElementById('status').textContent =
    'TIDEREEL started. 14 landmarks, 36 quests, 4 vehicles, 3 endings. Roads flood at night.';
}

// ---- Deterministic staged scenes for screenshots (?shot=cover|map|night|ending) ----
function stageShot(name) {
  G.screen = 'play'; G.overlay = null; G.dialogue = null; dialogueQueue = [];
  G.save = Object.assign(freshSave(), {
    shells: 184, bells: ['lighthouse', 'windmill'], streak: 4, bestStreak: 6,
    discovered: LANDMARKS.slice(0, 9).map(l => l.id),
    questsDone: QUESTS.slice(0, 9).map(q => q.id),
    codex: SPECIES.slice(0, 9).map(s => s.id), kits: 3, photos: 7,
    upgrades: { engine: 1, sails: 1, wings: 1, lantern: 1 },
  });
  const roadPt = (a, b, frac) => {
    const road = world.roads.find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a));
    const pts = road.a === a ? road.pts : [...road.pts].reverse();
    const i = Math.min(pts.length - 2, Math.floor(frac * (pts.length - 1)));
    const t = frac * (pts.length - 1) - i;
    return [lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t),
            Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])];
  };
  if (name === 'cover') {
    G.tideT = 34;
    const [x, y, ang] = roadPt('orchard', 'harbor', 0.58);
    Object.assign(player, { x, y, angle: ang, vehicle: 'buggy', speed: 392, fuel: 78, health: 92, stamina: 84 });
    cam.x = x - 90; cam.y = y - 150; cam.zoom = 0.84;
    trackQuest('story4', true); G.questStage = 'deliver';
    banner('EVERY ROAD BECOMES A RIVER', '14 landmarks · 36 quests · 4 vehicles · 24 species · 6 bells · 3 endings', 30);
  } else if (name === 'map') {
    G.tideT = 40;
    const [x, y, ang] = roadPt('festival', 'belltower', 0.4);
    Object.assign(player, { x, y, angle: ang, vehicle: 'buggy', speed: 0, fuel: 78 });
    cam.x = x; cam.y = y; cam.zoom = 0.7;
    trackQuest('story7', true); G.questStage = 'deliver';
    G.overlay = 'map';
  } else if (name === 'night') {
    G.tideT = 152;
    const [x, y, ang] = roadPt('harbor', 'orchard', 0.17);
    Object.assign(player, { x, y, angle: ang, vehicle: 'boat', speed: 318, fuel: 86, health: 95, stamina: 90 });
    cam.x = x + 40; cam.y = y - 170; cam.zoom = 0.84;
    trackQuest('race4', true); G.questStage = 'deliver'; G.raceTimer = 62; G.vexProgress = 0.1;
    banner('🌙 TIDE IN — THE STREETS ARE CANALS', 'Sail the flooded roads, or take the dry riverbeds', 30);
  } else if (name === 'ending') {
    G.tideT = 224;
    G.save.shells = 342; G.save.bells = [...BELLS];
    G.save.questsDone = QUESTS.slice(0, 31).map(q => q.id);
    G.save.codex = SPECIES.slice(0, 19).map(s => s.id);
    G.save.photos = 23;
    Object.assign(player, { x: 2600, y: 2620, angle: -0.18, vehicle: 'glider', speed: 452, fuel: 100, stamina: 72, health: 100 });
    cam.x = 2720; cam.y = 2740; cam.zoom = 0.7;
    trackQuest('story11', true); G.questStage = 'deliver';
    G.statsPanel = true;
    banner('🌅 DAWN OVER PLUMFALL', 'Six bells restored — the Great Bell awaits your choice', 30);
  }
  G.tide = tideAt(G.tideT); lastPhase = G.tide.phase;
  G.nearestId = nearestLandmark(player.x, player.y).id;
  computeRoute();
  if (name === 'night') { G.vexProgress = 0.1; G.vexPos = routePointAt(0.1); } // Vex in frame, astern
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shotMode) update(dt);
  else { G.time += dt; G.tide = tideAt(G.tideT); player.anim += dt * 6; }
  render();
  requestAnimationFrame(frame);
}
if (shotMode) stageShot(shotMode);
render(); // first paint immediately, even before the first animation frame
requestAnimationFrame(frame);
