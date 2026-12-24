// 07-hud.js — the dense, readable interface: quest card, minimap with a tide
// ring, full parchment map, quest log, codex, dialogue, banners, title and
// ending screens. Every screen registers click zones for the mouse.

import { WORLD, LANDMARKS, LM, QUESTS, SPECIES, VEHICLES, ENDINGS, HOOK, UPGRADES, BELLS } from './01-world-data.js';
import { clamp, dist, tideForecast, windAt } from './02-tide-engine.js';
import { questState, objectiveText, objectivePoint, campaignLine, statsLine, BELL_COST } from './05-quests.js';

export const INK = '#2c2418', PAPER = 'rgba(253,246,228,0.94)', TEAL = '#147d78', GOLD = '#d9a83a';
export function panel(g, x, y, w, h, r = 14, fill = PAPER) {
  g.save();
  g.shadowColor = 'rgba(10,25,35,0.35)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
  g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = 'rgba(140,110,70,0.55)'; g.lineWidth = 2;
  g.beginPath(); g.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, r - 2); g.stroke();
  g.restore();
}
export function text(g, str, x, y, size, color = INK, bold = false, align = 'left', font = 'system-ui, sans-serif') {
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.font = `${bold ? '700 ' : ''}${size}px ${font}`;
  g.fillText(str, x, y);
}
export function wrap(g, str, x, y, maxW, size, color = INK, lh = size * 1.32, bold = false) {
  g.font = `${bold ? '700 ' : ''}${size}px system-ui, sans-serif`;
  const words = str.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (g.measureText(line + w).width > maxW && line) { text(g, line.trim(), x, yy, size, color, bold); yy += lh; line = ''; }
    line += w + ' ';
  }
  if (line.trim()) text(g, line.trim(), x, yy, size, color, bold);
  return yy + lh;
}
function bar(g, x, y, w, frac, color, label) {
  g.fillStyle = 'rgba(44,36,24,0.75)';
  g.beginPath(); g.roundRect(x - 2, y - 2, w + 4, 13, 6); g.fill();
  g.fillStyle = color;
  g.beginPath(); g.roundRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), 9, 4.5); g.fill();
  if (label) text(g, label, x + w + 9, y + 9, 12.5, '#5a4a34', true);
}
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---- In-world HUD ------------------------------------------------------------
export function drawHUD(g, G) {
  const { W, H, save, tide, player } = G;
  // Top-left: quest card (or campaign card when idle).
  panel(g, 16, 16, 348, G.activeQuest ? 134 : 92);
  if (G.activeQuest) {
    const q = G.activeQuest, pt = objectivePoint(q, G.questStage);
    const d = Math.round(dist(player.x, player.y, pt.x, pt.y) / 10);
    text(g, `${q.type === 'story' ? '✉ STORY' : q.type === 'photo' ? '📷 PHOTO' : '🏁 RACE'}  ·  ${q.reward} 🐚`,
         32, 42, 12.5, TEAL, true);
    text(g, q.title, 32, 66, 19, INK, true, 'left', 'Georgia, serif');
    wrap(g, objectiveText(q, G.questStage), 32, 88, 316, 13.5, '#5a4a34', 17);
    text(g, `◎ ${pt.name} · ${d} m`, 32, 138, 13.5, '#a34d2e', true);
    if (q.type === 'race' && G.questStage === 'deliver') {
      const left = Math.max(0, q.par - G.raceTimer);
      text(g, `⏱ ${mmss(left)}   Vex ${Math.round(G.vexProgress * 100)}%`, 218, 138, 13.5,
           left < 20 ? '#c0392b' : TEAL, true);
    }
  } else {
    text(g, '🔔 THE TIDE CAMPAIGN', 32, 42, 12.5, TEAL, true);
    wrap(g, campaignLine(save), 32, 66, 316, 15, INK, 20, true);
    text(g, 'Tab: quest log · E: talk / ride · M: map', 32, 98, 12.5, '#5a4a34');
  }
  // Top-centre: tide clock — the most important number on the island.
  const tw = 372, fc = tideForecast(tide), wind = windAt(G.tideT || 0);
  panel(g, W / 2 - tw / 2, 16, tw, 82, 14, tide.warn ? 'rgba(255,232,200,0.96)' : PAPER);
  text(g, `${tide.icon} ${tide.label}`, W / 2, 40, 16.5, tide.warn ? '#b3541e' : INK, true, 'center', 'Georgia, serif');
  const frac = 1 - tide.nextFlip / (tide.phase === 'day' || tide.phase === 'night' ? 90 : 30);
  bar(g, W / 2 - 150, 50, 190, frac, tide.flood > 0.5 ? '#3d97bd' : GOLD);
  text(g, `bell in ${mmss(tide.nextFlip)}`, W / 2 + 52, 59, 13, '#5a4a34', true);
  text(g, `next: ${fc.next} · ${fc.ride} · wind ${wind.label}`, W / 2, 86, 12, TEAL, true, 'center');
  // Bottom-left: body + vehicle.
  panel(g, 16, H - 118, 292, 102);
  const veh = VEHICLES.find(v => v.id === player.vehicle);
  text(g, veh ? `${veh.icon} ${veh.name}` : '🐾 On paw', 32, H - 92, 16, INK, true, 'left', 'Georgia, serif');
  text(g, `${Math.round(Math.abs(player.speed) / 10)} km/h`, 292, H - 92, 14, TEAL, true, 'right');
  bar(g, 32, H - 78, 150, player.health / 100, '#e4574d', 'health');
  bar(g, 32, H - 56, 150, player.stamina / 100, '#7ac74f', player.vehicle === 'glider' ? 'glide' : 'stamina');
  bar(g, 32, H - 34, 150, player.fuel / 100, '#f2a33a', player.vehicle === 'boat' ? 'sail wind' : 'fuel');
  // Bottom-right: purse, bells, progress.
  panel(g, W - 308, H - 118, 292, 102);
  text(g, `🐚 ${save.shells}`, W - 292, H - 88, 21, INK, true, 'left', 'Georgia, serif');
  text(g, `🔔 ${save.bells.length}/6 bells`, W - 32, H - 88, 16, TEAL, true, 'right');
  text(g, `✉ ${save.questsDone.length}/36 quests`, W - 292, H - 58, 14.5, '#5a4a34', true);
  text(g, `🦋 ${save.codex.length}/24 species`, W - 32, H - 58, 14.5, '#5a4a34', true, 'right');
  text(g, `🔥 streak ×${save.streak || 0}`, W - 292, H - 32, 13.5, '#a34d2e', true);
  text(g, `🧭 ${(save.discovered || []).length}/14 landmarks found`, W - 32, H - 32, 13.5, '#5a4a34', true, 'right');
  drawMinimap(g, G);
  // Context prompt, centre-bottom.
  if (G.prompt) {
    g.font = '700 16px system-ui, sans-serif';
    const w = g.measureText(G.prompt).width + 44;
    panel(g, W / 2 - w / 2, H - 86, w, 40, 20, 'rgba(30,42,52,0.88)');
    text(g, G.prompt, W / 2, H - 60, 16, '#fff6e0', true, 'center');
  }
}

export function drawMinimap(g, G) {
  const { W, save, tide, player } = G;
  const mw = 236, mh = 174, mx = W - mw - 16, my = 16;
  panel(g, mx - 6, my - 6, mw + 12, mh + 40, 14);
  g.save();
  g.beginPath(); g.roundRect(mx, my, mw, mh, 9); g.clip();
  if (G.ground) g.drawImage(G.ground, mx, my, mw, mh);
  if (tide.flood > 0.05) { g.fillStyle = `rgba(30,70,120,${0.28 * tide.flood})`; g.fillRect(mx, my, mw, mh); }
  const sx = x => mx + x / WORLD.w * mw, sy = y => my + y / WORLD.h * mh;
  if (G.routePts && G.routePts.length > 1) {
    g.strokeStyle = '#ff5a3c'; g.lineWidth = 3; g.setLineDash([2, 7]); g.lineCap = 'round';
    g.beginPath(); G.routePts.forEach(([x, y], i) => i ? g.lineTo(sx(x), sy(y)) : g.moveTo(sx(x), sy(y)));
    g.stroke(); g.setLineDash([]);
  }
  for (const l of LANDMARKS) {
    g.fillStyle = save.bells.includes(l.id) ? GOLD : '#fff6e0';
    g.strokeStyle = 'rgba(44,36,24,0.8)'; g.lineWidth = 1.4;
    g.beginPath(); g.arc(sx(l.x), sy(l.y), 4, 0, 7); g.fill(); g.stroke();
  }
  if (G.activeQuest) {
    const pt = objectivePoint(G.activeQuest, G.questStage);
    const pulse = 7 + Math.sin(G.time * 5) * 2.5;
    g.strokeStyle = '#ff5a3c'; g.lineWidth = 3;
    g.beginPath(); g.arc(sx(pt.x), sy(pt.y), pulse, 0, 7); g.stroke();
    text(g, '◎', sx(pt.x), sy(pt.y) + 5, 15, '#ff5a3c', true, 'center');
  }
  if (G.waypoint) text(g, '⚑', sx(G.waypoint.x), sy(G.waypoint.y) + 5, 15, '#147d78', true, 'center');
  if (G.vexPos) { // rival courier, live on the minimap
    g.fillStyle = '#ff5a3c'; g.strokeStyle = '#fff'; g.lineWidth = 2;
    g.beginPath(); g.arc(sx(G.vexPos[0]), sy(G.vexPos[1]), 6, 0, 7); g.fill(); g.stroke();
    text(g, 'VEX', sx(G.vexPos[0]), sy(G.vexPos[1]) - 10, 10.5, '#c0392b', true, 'center');
  }
  // Player arrow.
  g.save(); g.translate(sx(player.x), sy(player.y)); g.rotate(player.angle);
  g.fillStyle = '#ffffff'; g.strokeStyle = INK; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(10, 0); g.lineTo(-7, -6); g.lineTo(-4, 0); g.lineTo(-7, 6); g.closePath();
  g.fill(); g.stroke(); g.restore();
  g.restore();
  text(g, `◎ ${LM[G.nearestId].name}`, mx + 2, my + mh + 24, 13.5, INK, true);
  text(g, 'M: full map', mx + mw - 2, my + mh + 24, 12, '#5a4a34', false, 'right');
  G.clickZones.push({ x: mx, y: my, w: mw, h: mh, action: 'openMap' });
}

// ---- Full map -----------------------------------------------------------------
export function drawFullMap(g, G) {
  const { W, H, save, tide, player } = G;
  g.fillStyle = 'rgba(12,26,38,0.72)'; g.fillRect(0, 0, W, H);
  const pw = Math.min(W - 48, 1060), ph = Math.min(H - 40, 720);
  const px = (W - pw) / 2, py = (H - ph) / 2;
  panel(g, px, py, pw, ph, 18, 'rgba(250,240,214,0.98)');
  text(g, 'TIDEREEL ISLE', px + 30, py + 44, 30, INK, true, 'left', 'Georgia, serif');
  text(g, `${tide.icon} ${tide.label} — bell in ${mmss(tide.nextFlip)} · click to set a waypoint · M / Esc to close`,
       px + 30, py + 70, 14.5, '#5a4a34');
  const mw = pw - 250, mh = ph - 120, mx = px + 24, my = py + 88;
  g.save(); g.beginPath(); g.roundRect(mx, my, mw, mh, 12); g.clip();
  if (G.ground) g.drawImage(G.ground, mx, my, mw, mh);
  if (tide.flood > 0.05) { g.fillStyle = `rgba(30,70,120,${0.30 * tide.flood})`; g.fillRect(mx, my, mw, mh); }
  const sx = x => mx + x / WORLD.w * mw, sy = y => my + y / WORLD.h * mh;
  if (G.routePts && G.routePts.length > 1) {
    g.strokeStyle = '#ff5a3c'; g.lineWidth = 4; g.setLineDash([3, 9]); g.lineCap = 'round';
    g.beginPath(); G.routePts.forEach(([x, y], i) => i ? g.lineTo(sx(x), sy(y)) : g.moveTo(sx(x), sy(y)));
    g.stroke(); g.setLineDash([]);
  }
  g.restore();
  G.clickZones.push({ x: mx, y: my, w: mw, h: mh, action: 'mapWaypoint', mx, my, mw, mh });
  for (const l of LANDMARKS) {
    const x = sx(l.x), y = sy(l.y);
    g.fillStyle = save.bells.includes(l.id) ? GOLD : '#fff6e0';
    g.strokeStyle = INK; g.lineWidth = 1.6;
    g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.stroke();
    text(g, l.icon, x, y + 5.5, 13, INK, false, 'center');
    g.font = '700 12.5px system-ui, sans-serif';
    const name = l.name.replace('Kite Festival Field', 'Festival Field').replace('Starfall Observatory', 'Observatory');
    const tw = g.measureText(name).width;
    g.fillStyle = 'rgba(253,246,228,0.88)';
    g.beginPath(); g.roundRect(x - tw / 2 - 5, y + 13, tw + 10, 17, 5); g.fill();
    text(g, name, x, y + 26, 12.5, INK, true, 'center');
    if (BELLS.includes(l.id) && !save.bells.includes(l.id))
      text(g, '🔔?', x + 15, y - 8, 13, '#b3541e', true, 'center');
  }
  if (G.activeQuest) {
    const pt = objectivePoint(G.activeQuest, G.questStage);
    g.strokeStyle = '#ff5a3c'; g.lineWidth = 3.5;
    g.beginPath(); g.arc(sx(pt.x), sy(pt.y), 19 + Math.sin(G.time * 5) * 3, 0, 7); g.stroke();
  }
  if (G.waypoint) text(g, '⚑', sx(G.waypoint.x), sy(G.waypoint.y) + 7, 22, TEAL, true, 'center');
  g.save(); g.translate(sx(player.x), sy(player.y)); g.rotate(player.angle);
  g.fillStyle = '#ff5a3c'; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(14, 0); g.lineTo(-10, -8); g.lineTo(-5, 0); g.lineTo(-10, 8); g.closePath();
  g.fill(); g.stroke(); g.restore();
  text(g, 'N ↑', mx + mw - 26, my + 30, 17, INK, true, 'center', 'Georgia, serif');
  // Legend column.
  const lx = px + pw - 208;
  text(g, 'LEGEND', lx, py + 112, 15, TEAL, true);
  const rows = [
    ['◎', 'quest objective'], ['⚑', 'your waypoint'], ['🔔', 'bell restored'],
    ['🔔?', 'bell to restore (' + BELL_COST + ' 🐚)'], ['⛵', 'boat sails flooded roads'],
    ['🦋', 'glider launches high'], ['🔧', 'workshops: harbor/quarry/festival'],
  ];
  rows.forEach(([icon, label], i) => {
    text(g, icon, lx, py + 142 + i * 30, 15, INK, false, 'left');
    wrap(g, label, lx + 34, py + 142 + i * 30, 160, 13, '#5a4a34', 16);
  });
  wrap(g, campaignLine(save), lx, py + ph - 92, 192, 13.5, INK, 18, true);
  wrap(g, statsLine(save, SPECIES.length), lx, py + ph - 48, 190, 13, '#5a4a34', 18);
}

// ---- Quest log / codex ---------------------------------------------------------
export function drawQuestLog(g, G) {
  const { W, H, save } = G;
  g.fillStyle = 'rgba(12,26,38,0.66)'; g.fillRect(0, 0, W, H);
  const pw = Math.min(W - 60, 880), ph = Math.min(H - 50, 700);
  const px = (W - pw) / 2, py = (H - ph) / 2;
  panel(g, px, py, pw, ph, 18);
  text(g, '✉ Courier\u2019s Quest Log', px + 30, py + 46, 27, INK, true, 'left', 'Georgia, serif');
  text(g, `${save.questsDone.length}/36 done · click an available quest to track it · Tab / Esc to close`,
       px + 30, py + 72, 14, '#5a4a34');
  const cols = [['story', '✉ Story deliveries'], ['photo', '📷 Photo tasks'], ['race', '🏁 Races & rescues']];
  cols.forEach(([type, label], ci) => {
    const cx = px + 28 + ci * (pw - 56) / 3, cw = (pw - 56) / 3 - 14;
    text(g, label, cx, py + 108, 16, TEAL, true, 'left', 'Georgia, serif');
    QUESTS.filter(q => q.type === type).forEach((q, i) => {
      const y = py + 122 + i * 42, st = questState(q, save, G.activeQuest?.id);
      const fill = st === 'done' ? 'rgba(122,199,79,0.20)' : st === 'active' ? 'rgba(255,90,60,0.16)'
                 : st === 'locked' ? 'rgba(120,110,95,0.12)' : 'rgba(255,255,255,0.55)';
      g.fillStyle = fill; g.beginPath(); g.roundRect(cx, y, cw, 37, 8); g.fill();
      if (st === 'active') { g.strokeStyle = '#ff5a3c'; g.lineWidth = 2;
        g.beginPath(); g.roundRect(cx, y, cw, 37, 8); g.stroke(); }
      const mark = st === 'done' ? '✔' : st === 'locked' ? '🔒' : st === 'active' ? '◎' : '○';
      text(g, `${mark} ${q.title}`, cx + 9, y + 17, 12.8, st === 'locked' ? '#8a7a63' : INK, st !== 'locked');
      text(g, `${LM[q.from].name.split(' ')[0]} → ${LM[q.to].name.split(' ')[0]} · ${q.reward} 🐚`,
           cx + 9, y + 32, 11.5, '#7a6a52');
      if (st === 'available') G.clickZones.push({ x: cx, y, w: cw, h: 37, action: 'trackQuest', id: q.id });
    });
  });
}
export function drawCodex(g, G) {
  const { W, H, save } = G;
  g.fillStyle = 'rgba(12,26,38,0.66)'; g.fillRect(0, 0, W, H);
  const pw = Math.min(W - 60, 900), ph = Math.min(H - 50, 660);
  const px = (W - pw) / 2, py = (H - ph) / 2;
  panel(g, px, py, pw, ph, 18);
  text(g, '🦋 Island Codex', px + 30, py + 46, 27, INK, true, 'left', 'Georgia, serif');
  text(g, `${save.codex.length}/24 species spotted · glowing spots near landmarks hide the rest · C / Esc to close`,
       px + 30, py + 72, 14, '#5a4a34');
  SPECIES.forEach((sp, i) => {
    const cx = px + 28 + (i % 4) * (pw - 56) / 4, cy = py + 92 + Math.floor(i / 4) * 88;
    const cw = (pw - 56) / 4 - 12, found = save.codex.includes(sp.id);
    g.fillStyle = found ? 'rgba(255,255,255,0.6)' : 'rgba(120,110,95,0.13)';
    g.beginPath(); g.roundRect(cx, cy, cw, 78, 10); g.fill();
    g.fillStyle = found ? sp.color : '#b8ab94';
    g.beginPath(); g.arc(cx + 26, cy + 30, 15, 0, 7); g.fill();
    text(g, found ? '👁' : '?', cx + 26, cy + 36, 15, '#fff', true, 'center');
    text(g, found ? sp.name : 'Undiscovered', cx + 50, cy + 27, 13.5, found ? INK : '#8a7a63', true);
    text(g, found ? `${sp.kind} · ${LM[sp.home].name}` : `near ${LM[sp.home].name}`, cx + 50, cy + 45, 11.5, '#7a6a52');
    if (found) wrap(g, sp.note, cx + 12, cy + 68, cw - 20, 11.5, '#5a4a34', 14);
  });
}

// ---- Dialogue, banners, toasts, photo card -------------------------------------
export function drawDialogue(g, G) {
  const { W, H } = G, d = G.dialogue;
  const pw = Math.min(W - 80, 760), px = (W - pw) / 2, py = H - 218;
  panel(g, px, py, pw, 128, 16);
  g.fillStyle = d.color || TEAL;
  g.beginPath(); g.arc(px + 52, py + 52, 30, 0, 7); g.fill();
  text(g, d.icon || '💬', px + 52, py + 63, 30, '#fff', false, 'center');
  text(g, d.name, px + 100, py + 44, 19, INK, true, 'left', 'Georgia, serif');
  wrap(g, d.line, px + 100, py + 74, pw - 140, 16, '#463a28', 22);
  text(g, 'E / click ▸', px + pw - 24, py + 112, 13, TEAL, true, 'right');
  G.clickZones.push({ x: px, y: py, w: pw, h: 128, action: 'advanceDialogue' });
}
export function drawBanner(g, G) {
  const b = G.banner; if (!b) return;
  const age = G.time - b.at, life = b.life || 3.6;
  if (age > life) return;
  const a = clamp(Math.min(age / 0.35, (life - age) / 0.6), 0, 1);
  g.save(); g.globalAlpha = a;
  const y = 108;
  let size = 33;
  g.font = `700 ${size}px Georgia, serif`;
  while (g.measureText(b.title).width > G.W - 570 && size > 24) { size -= 2; g.font = `700 ${size}px Georgia, serif`; }
  const w = Math.max(g.measureText(b.title).width, 420) + 70;
  panel(g, G.W / 2 - w / 2, y, w, b.sub ? 76 : 58, 16, 'rgba(24,38,50,0.86)');
  text(g, b.title, G.W / 2, y + 40, size, '#ffe9b8', true, 'center', 'Georgia, serif');
  if (b.sub) text(g, b.sub, G.W / 2, y + 66, 15.5, '#d8ecf4', false, 'center');
  g.restore();
}
export function drawToast(g, G) {
  if (!G.toast || G.time - G.toast.at > 4) return;
  const a = clamp((4 - (G.time - G.toast.at)) / 0.6, 0, 1);
  g.save(); g.globalAlpha = a;
  g.font = '700 15.5px system-ui, sans-serif';
  const w = g.measureText(G.toast.text).width + 48;
  panel(g, G.W / 2 - w / 2, G.H - 150, w, 42, 21, 'rgba(253,246,228,0.96)');
  text(g, G.toast.text, G.W / 2, G.H - 123, 15.5, INK, true, 'center');
  g.restore();
}
export function drawPhotoCard(g, G) {
  const p = G.photoCard; if (!p || G.time - p.at > 5) return;
  const w = 300, h = 216, x = G.W - w - 24, y = 252;
  g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(-0.03); g.translate(-w / 2, -h / 2);
  panel(g, 0, 0, w, h, 8, '#fffdf6');
  if (p.img) g.drawImage(p.img, 14, 14, w - 28, h - 74);
  text(g, `📷 ${p.title}`, 16, h - 36, 16, INK, true, 'left', 'Georgia, serif');
  text(g, p.caption, 16, h - 14, 12.5, '#7a6a52');
  g.restore();
}

// ---- Title / help / workshop / endings ------------------------------------------
export function drawTitle(g, G) {
  const { W, H } = G;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(10,30,48,0.42)'); grad.addColorStop(0.55, 'rgba(10,30,48,0.10)');
  grad.addColorStop(1, 'rgba(10,30,48,0.55)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.save();
  g.shadowColor = 'rgba(0,20,35,0.65)'; g.shadowBlur = 18; g.shadowOffsetY = 5;
  text(g, 'TIDEREEL', W / 2, 128, 92, '#fff6e0', true, 'center', 'Georgia, serif');
  g.restore();
  text(g, 'every road becomes a river when the tide bell rings', W / 2, 166, 23, '#ffe9b8', false, 'center', 'Georgia, serif');
  // The quantified hook, big enough to read from across the room.
  const hw = 760;
  panel(g, W / 2 - hw / 2, 188, hw, 52, 26, 'rgba(20,36,50,0.82)');
  text(g, HOOK, W / 2, 222, 21.5, '#fff6e0', true, 'center');
  const buttons = G.hasSave
    ? [['continue', '▶  Continue the route'], ['new', '✉  New Game'], ['help', '？  How to Play']]
    : [['new', '✉  New Game — start delivering'], ['help', '？  How to Play']];
  buttons.forEach(([action, label], i) => {
    const bw = 400, bh = 58, bx = W / 2 - bw / 2, by = H - 268 + i * 72;
    const hover = G.mouse.x >= bx && G.mouse.x <= bx + bw && G.mouse.y >= by && G.mouse.y <= by + bh;
    panel(g, bx, by, bw, bh, 16, hover ? 'rgba(255,233,184,0.97)' : PAPER);
    text(g, label, W / 2, by + 38, 20, INK, true, 'center', 'Georgia, serif');
    G.clickZones.push({ x: bx, y: by, w: bw, h: bh, action });
  });
  text(g, 'WASD move/drive · E ride & talk · F photo · M map · Tab quests · C codex · H help · N sound',
       W / 2, H - 26, 14.5, 'rgba(255,246,224,0.92)', true, 'center');
}
export function drawHelp(g, G) {
  const { W, H } = G;
  g.fillStyle = 'rgba(12,26,38,0.7)'; g.fillRect(0, 0, W, H);
  const pw = Math.min(W - 60, 820), ph = Math.min(H - 50, 640);
  const px = (W - pw) / 2, py = (H - ph) / 2;
  panel(g, px, py, pw, ph, 18);
  text(g, 'How to courier a drowning island', px + 32, py + 50, 27, INK, true, 'left', 'Georgia, serif');
  const lines = [
    ['☀ By day', 'Roads are dry and fast. Rivers are shallow fords. The boat is beached and grumpy.'],
    ['🌙 By night', 'The tide floods every road into a canal. Boats sail the streets; buggies bog down; dry riverbeds become shortcuts.'],
    ['🔔 The bell', 'A full tide cycle is 4 minutes. Watch the clock up top — it warns you 15s before the flip.'],
    ['🎯 Quests', '36 jobs: 12 story deliveries, 12 photo tasks (F at the viewpoint), 12 races against Vex. Tab opens the log.'],
    ['🚲 Vehicles', 'Bike, buggy, tide boat, moth glider. E to ride. Gliders launch from high landmarks. R uses a repair kit.'],
    ['🐚 Shells', 'Earn shells, spend them at workshops (harbor / quarry / festival) on engine, sails, wings, lantern.'],
    ['🔔 Bells', `Restore 6 tide bells (${BELL_COST} 🐚 each, press E at the landmark), then choose your ending at the Great Bell.`],
    ['⌨ Controls', 'WASD/arrows move · Shift run/boost · Space brake · E interact · F photo · M map · Tab quests · C codex · wheel zoom · click map for waypoint · N sound · H this screen'],
  ];
  lines.forEach(([k, v], i) => {
    text(g, k, px + 34, py + 96 + i * 62, 16.5, TEAL, true);
    wrap(g, v, px + 168, py + 96 + i * 62, pw - 204, 15, '#463a28', 21);
  });
  text(g, 'H / Esc / click to close', px + pw / 2, py + ph - 24, 14, '#7a6a52', true, 'center');
  G.clickZones.push({ x: 0, y: 0, w: W, h: H, action: 'closeOverlay' });
}
export function drawWorkshop(g, G) {
  const { W, H, save } = G;
  g.fillStyle = 'rgba(12,26,38,0.66)'; g.fillRect(0, 0, W, H);
  const pw = 640, ph = 470, px = (W - pw) / 2, py = (H - ph) / 2;
  panel(g, px, py, pw, ph, 18);
  text(g, '🔧 Workshop', px + 32, py + 50, 28, INK, true, 'left', 'Georgia, serif');
  text(g, `🐚 ${save.shells} shells · repairs & refuel are free here · Esc to leave`, px + 32, py + 78, 14.5, '#5a4a34');
  UPGRADES.forEach((u, i) => {
    const y = py + 100 + i * 76, lvl = save.upgrades[u.id];
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath(); g.roundRect(px + 28, y, pw - 56, 64, 12); g.fill();
    text(g, `${u.icon} ${u.name}`, px + 48, y + 28, 17.5, INK, true, 'left', 'Georgia, serif');
    text(g, u.blurb, px + 48, y + 50, 13.5, '#5a4a34');
    text(g, '●'.repeat(lvl) + '○'.repeat(u.max - lvl), px + pw - 210, y + 30, 16, GOLD, true);
    if (lvl < u.max) {
      const cost = u.cost[lvl], afford = save.shells >= cost;
      panel(g, px + pw - 158, y + 12, 104, 40, 12, afford ? 'rgba(20,125,120,0.92)' : 'rgba(150,140,125,0.7)');
      text(g, `Buy ${cost} 🐚`, px + pw - 106, y + 38, 15, '#fff', true, 'center');
      if (afford) G.clickZones.push({ x: px + pw - 158, y: y + 12, w: 104, h: 40, action: 'buyUpgrade', id: u.id });
    } else text(g, 'MAX', px + pw - 106, y + 38, 15, TEAL, true, 'center');
  });
  panel(g, px + 28, py + ph - 58, 250, 40, 12, 'rgba(255,255,255,0.7)');
  text(g, `🔧 Buy repair kit · 25 🐚 (have ${save.kits})`, px + 42, py + ph - 32, 14.5, INK, true);
  if (save.shells >= 25) G.clickZones.push({ x: px + 28, y: py + ph - 58, w: 250, h: 40, action: 'buyKit' });
}
export function drawEndingChoice(g, G) {
  const { W, H, save } = G;
  g.fillStyle = 'rgba(10,24,40,0.62)'; g.fillRect(0, 0, W, H);
  text(g, '🔔 The Great Bell is awake', W / 2, 110, 42, '#ffe9b8', true, 'center', 'Georgia, serif');
  text(g, 'Six bells restored. The tide holds its breath. Courier — how does your story end?',
       W / 2, 146, 17.5, '#e8f2f8', false, 'center');
  ENDINGS.forEach((e, i) => {
    const bw = 340, bh = 240, bx = W / 2 + (i - 1) * (bw + 26) - bw / 2, by = 196;
    const hover = G.mouse.x >= bx && G.mouse.x <= bx + bw && G.mouse.y >= by && G.mouse.y <= by + bh;
    panel(g, bx, by, bw, bh, 18, hover ? 'rgba(255,233,184,0.98)' : PAPER);
    text(g, ['🔔', '⛵', '🗼'][i], bx + bw / 2, by + 66, 46, INK, false, 'center');
    text(g, e.title, bx + bw / 2, by + 112, 21, INK, true, 'center', 'Georgia, serif');
    wrap(g, e.text.split('.')[0] + '.', bx + 26, by + 144, bw - 52, 14.5, '#5a4a34', 20);
    G.clickZones.push({ x: bx, y: by, w: bw, h: bh, action: 'chooseEnding', id: e.id });
  });
  text(g, statsLine(save, SPECIES.length), W / 2, 492, 16, '#ffe9b8', true, 'center');
  text(g, 'Esc — not yet. There are still letters to deliver.', W / 2, 524, 14, '#cfe0ea', false, 'center');
}
export function drawEnding(g, G) {
  const { W, H, save } = G;
  const e = ENDINGS.find(x => x.id === save.ending) || ENDINGS[0];
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(16,32,54,0.55)'); grad.addColorStop(1, 'rgba(16,32,54,0.78)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  text(g, '✉ THE LAST DELIVERY', W / 2, 120, 16, '#ffe9b8', true, 'center');
  text(g, e.title, W / 2, 176, 52, '#fff6e0', true, 'center', 'Georgia, serif');
  const pw = 720;
  panel(g, W / 2 - pw / 2, 212, pw, 168, 18);
  wrap(g, e.text, W / 2 - pw / 2 + 40, 256, pw - 80, 18, '#463a28', 27);
  panel(g, W / 2 - pw / 2, 404, pw, 92, 18, 'rgba(24,38,50,0.88)');
  text(g, statsLine(save, SPECIES.length), W / 2, 442, 19, '#ffe9b8', true, 'center');
  text(g, `Playtime ${mmss(save.playtime)} · ${save.photos} photos taken · thanks for couriering the tide`,
       W / 2, 472, 14.5, '#d8ecf4', false, 'center');
  const bw = 380, bx = W / 2 - bw / 2, by = 532;
  panel(g, bx, by, bw, 56, 16, PAPER);
  text(g, 'Keep exploring the island ▸', W / 2, by + 37, 18, INK, true, 'center', 'Georgia, serif');
  G.clickZones.push({ x: bx, y: by, w: bw, h: 56, action: 'keepExploring' });
}
