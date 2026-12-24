// 05-quests.js — 36 quests, one rival, six bells, three endings.
// Story deliveries unlock in a chain across the island; photo tasks and timed
// races open freely. Vex the rival courier races the timed jobs and can be
// out-routed when the tide flips the map under her wheels.

import { QUESTS, LM, BELLS } from './01-world-data.js';
import { clamp } from './02-tide-engine.js';

export const questById = id => QUESTS.find(q => q.id === id);

// Story quests must be done in order (the island's story); the rest are open.
export function questState(q, save, activeId) {
  if (save.questsDone.includes(q.id)) return 'done';
  if (q.id === activeId) return 'active';
  if (q.type === 'story') {
    const idx = Number(q.id.slice(5));
    const prevDone = idx === 0 || save.questsDone.includes('story' + (idx - 1));
    return prevDone ? 'available' : 'locked';
  }
  return 'available';
}
export function objectiveText(q, stage) {
  const from = LM[q.from].name, to = LM[q.to].name;
  if (q.type === 'story') return stage === 'pickup'
    ? `Collect the parcel at ${from} — talk to ${LM[q.from].npc}`
    : `Deliver to ${LM[q.to].npc} at ${to}`;
  if (q.type === 'photo') return stage === 'pickup'
    ? `Travel to ${from} for the photo`
    : `Photograph ${q.subject} — press F at the viewpoint`;
  return stage === 'pickup' ? `Meet the starter at ${from}` : `Reach ${to} before the timer — and before Vex`;
}
export function objectivePoint(q, stage) {
  const l = LM[stage === 'pickup' ? q.from : q.to];
  return { x: l.x, y: l.y, name: l.name };
}

// Vex runs the same job on a timer; her pace wobbles so races stay tense,
// and she is slower when floodwater bogs her buggy (route choice wins races).
export function vexProgress(elapsed, par, flood) {
  const pace = flood > 0.55 ? 0.78 : 1.0;          // she hates wet roads
  const wobble = Math.sin(elapsed * 0.35) * 0.02;
  return clamp((elapsed / (par * 1.06)) * pace + wobble, 0, 1);
}
export function raceVerdict(elapsed, par, vexDone) {
  if (elapsed <= par && !vexDone) return { win: true, label: 'You beat Vex AND the clock!' };
  if (elapsed <= par) return { win: true, label: 'In time — Vex got there first, barely.' };
  if (!vexDone) return { win: true, label: 'Late, but Vex is later. A win is a win.' };
  return { win: false, label: 'Vex wins this one. The tide owes you a rematch.' };
}

export const BELL_COST = 30;
export function bellsRestored(save) { return BELLS.filter(b => save.bells.includes(b)).length; }
export function finaleReady(save) { return bellsRestored(save) >= BELLS.length; }
export function campaignLine(save) {
  const n = bellsRestored(save);
  return finaleReady(save)
    ? 'All six bells restored — the Great Bell awaits your choice.'
    : `Restore the tide bells (${n}/6) to wake the Great Bell.`;
}
export function statsLine(save, speciesTotal) {
  return `${save.questsDone.length}/36 quests · ${save.codex.length}/${speciesTotal} species · ` +
         `${bellsRestored(save)}/6 bells · ${save.shells} shells`;
}
