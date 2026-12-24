// test.mjs — headless proof that the quantified hook is true in code and the
// island is traversable by day and by night. Run: node test.mjs
import { LANDMARKS, QUESTS, VEHICLES, ENDINGS, SPECIES, BELLS, LM } from './game/src/01-world-data.js';
import { tideAt, passability, findRoute, freshSave, serializeSave, parseSave, windAt, windMul, tideForecast, streakBonus } from './game/src/02-tide-engine.js';
import { buildWorld, biomeAt, isLand } from './game/src/03-terrain.js';
import { questState, vexProgress, raceVerdict, finaleReady } from './game/src/05-quests.js';

let pass = 0, fail = 0;
const ok = (cond, label) => { if (cond) { pass++; console.log('  ok  ' + label); }
                              else { fail++; console.log('FAIL  ' + label); } };

console.log('— the quantified hook —');
ok(LANDMARKS.length === 14, `14 named landmarks (got ${LANDMARKS.length})`);
ok(QUESTS.length === 36, `36 quests (got ${QUESTS.length})`);
ok(QUESTS.filter(q => q.type === 'story').length === 12, '12 story deliveries');
ok(QUESTS.filter(q => q.type === 'photo').length === 12, '12 photo tasks');
ok(QUESTS.filter(q => q.type === 'race').length === 12, '12 timed races/rescues');
ok(VEHICLES.length === 4, '4 vehicles');
ok(ENDINGS.length === 3, '3 endings');
ok(SPECIES.length === 24, '24 codex species');
ok(BELLS.length === 6, '6 tide bells to restore');
ok(new Set(LANDMARKS.map(l => l.id)).size === 14, 'landmark ids unique');
ok(QUESTS.every(q => LM[q.from] && LM[q.to]), 'every quest endpoint is a real landmark');
ok(SPECIES.every(s => LM[s.home]), 'every species has a home landmark');

console.log('— the tide flips the map —');
ok(tideAt(30).phase === 'day' && tideAt(30).flood === 0, 'day: roads dry (flood 0)');
ok(tideAt(160).phase === 'night' && tideAt(160).flood === 1, 'night: roads drowned (flood 1)');
ok(tideAt(105).flood > 0.3 && tideAt(105).flood < 0.8, 'dusk: water rising');
ok(tideAt(80).warn === true, 'bell warning 15s before the flip');
ok(passability('road', 'buggy', 0) === 1 && passability('road', 'buggy', 1) < 0.2,
   'buggy flies on dry roads, bogs down in flooded ones');
ok(passability('road', 'boat', 1) === 1 && passability('road', 'boat', 0) < 0.15,
   'boat sails flooded roads, beached on dry ones');
ok(passability('river', 'foot', 1) > 1 && passability('river', 'foot', 0) < 0.6,
   'dry riverbed is a night shortcut, a slow ford by day');
ok(passability('sea', 'boat', 0) === 1 && passability('sea', 'buggy', 0) === 0,
   'only the boat crosses the sea');

console.log('— every quest is completable, day and night —');
for (const [label, mover, flood] of [['foot by day', 'foot', 0], ['buggy by day', 'buggy', 0],
                                     ['boat by night', 'boat', 1], ['foot by night', 'foot', 1]]) {
  const bad = QUESTS.filter(q => !findRoute(q.from, q.to, mover, flood));
  ok(bad.length === 0, `all 36 quests routable: ${label}` + (bad.length ? ' — stuck: ' + bad.map(q => q.id) : ''));
}
const dayRoute = findRoute('harbor', 'marsh', 'buggy', 0);
const nightRoute = findRoute('harbor', 'marsh', 'boat', 1);
ok(!!dayRoute && !!nightRoute, 'harbor → marsh routable in both worlds');
console.log(`      day (buggy): ${dayRoute.path.join(' → ')}`);
console.log(`      night (boat): ${nightRoute.path.join(' → ')}`);
const allPairs = LANDMARKS.every(a => LANDMARKS.every(b =>
  a === b || (findRoute(a.id, b.id, 'foot', 0) && findRoute(a.id, b.id, 'foot', 1))));
ok(allPairs, 'all 14×13 landmark pairs connected on foot, day and night');

console.log('— world generation —');
const w1 = buildWorld(1), w2 = buildWorld(1);
ok(w1.roads.length >= 20, `${w1.roads.length} curved roads`);
ok(w1.bridges.length >= 3, `${w1.bridges.length} bridges where roads cross rivers`);
ok(w1.decor.length > 1500, `${w1.decor.length} trees/rocks/reeds placed`);
ok(w1.houses.length > 50, `${w1.houses.length} houses in villages`);
ok(w1.decor.length === w2.decor.length && w1.houses[0].x === w2.houses[0].x, 'same seed, same island');
ok(LANDMARKS.every(l => isLand(l.x, l.y)), 'every landmark stands on land');
ok(w1.surfaceAt(LM.harbor.x, LM.harbor.y) === 'road' || w1.surfaceAt(LM.harbor.x, LM.harbor.y) === 'land',
   'harbor surface is traversable');
ok(biomeAt(LM.saltflats.x, LM.saltflats.y) === 'salt' && biomeAt(LM.marsh.x, LM.marsh.y) === 'marsh', 'salt flats & marsh biomes placed');

console.log('— quest logic —');
const save = freshSave();
ok(questState(QUESTS[0], save, null) === 'available', 'first story quest available');
ok(questState(QUESTS[1], save, null) === 'locked', 'second story quest locked until first is done');
save.questsDone.push('story0');
ok(questState(QUESTS[1], save, null) === 'available', 'story chain unlocks in order');
ok(vexProgress(10, 100, 0) > vexProgress(10, 100, 1), 'Vex is slower in floodwater (out-route her)');
ok(raceVerdict(50, 100, false).win && !raceVerdict(150, 100, true).win, 'race verdicts sane');
save.bells = [...BELLS];
ok(finaleReady(save), 'six bells wake the Great Bell');

console.log('— save roundtrip —');
const s2 = freshSave(); s2.shells = 321; s2.questsDone = ['story0', 'photo3']; s2.bells = ['windmill'];
const back = parseSave(serializeSave(s2));
ok(back.shells === 321 && back.questsDone.length === 2 && back.bells[0] === 'windmill', 'save/load roundtrip');
ok(parseSave('not json') === null && parseSave('{"v":9}') === null, 'corrupt saves rejected');

console.log('— v2 systems: forecast, wind, streak, discovery —');
ok(tideForecast(tideAt(30)).next.includes('dusk'), 'forecast: day warns of dusk');
ok(tideForecast(tideAt(160)).ride.includes('sail'), 'forecast: night says sail the streets');
ok(windMul('boat', windAt(100).angle, windAt(100)) > 1, 'tailwind speeds the boat');
ok(windMul('boat', windAt(100).angle + Math.PI, windAt(100)) < 1, 'headwind bites the boat');
ok(windMul('buggy', 0, windAt(100)) === 1, 'wind ignores wheels');
ok(streakBonus(1) === 0 && streakBonus(3) === 6 && streakBonus(99) === 15, 'streak bonus grows, capped');
const sv = freshSave();
ok(Array.isArray(sv.discovered) && sv.streak === 0, 'save carries discovery + streak');
sv.discovered = ['harbor','lighthouse']; sv.streak = 4;
const sv2 = parseSave(serializeSave(sv));
ok(sv2.discovered.length === 2 && sv2.streak === 4, 'discovery/streak survive save roundtrip');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
