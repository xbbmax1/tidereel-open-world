[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/xbbmax1/tidereel-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/xbbmax1/tidereel-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Built for the [make.fun best open world game bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).

# TIDEREEL — every road becomes a river when the tide bell rings

**14 landmarks · 36 quests · 4 vehicles · 24 species · 6 bells · 3 endings · 1 drowning map**

An open-world courier adventure on one hand-authored island. You are the
new letter-cat of Gullhaven Harbor. By day the roads are dry and the rivers
are shallow fords. At night the tide bell rings, every road floods into a
canal, boats sail the streets, buggies bog down — and the dry riverbeds
become shortcuts. Route choice literally changes with the clock, so every
delivery is a small argument with the tide.

## How to play

- Deliver the 12 story letters across the island, take 12 photo tasks
  (press **F** at the viewpoint), and win 12 timed races/rescues against
  Vex, the rival courier — she is slower in floodwater, so out-route her.
- Earn **shells** and spend them at workshops (Gullhaven Harbor, Echo
  Quarry, Kite Festival Field) on engine, sails, moth wings and lantern.
- Restore the **6 tide bells** (30 shells each, press **E** at the
  landmark), then face the Great Tide Bell and choose one of **3 endings**:
  *Ring the Great Bell*, *Sail Beyond the Map*, or *Stay and Keep the Light*.
- Plan with the **tide forecast** (next flip + recommended vehicle + wind
  direction on the HUD): tailwinds speed boat and glider, headwinds bite.
  First visits **discover landmarks** (+10 shells, 14 to find), and
  consecutive completions build a **delivery streak** bonus — losing a race
  to Vex resets it. Vex is tracked live on the minimap during races.
- Spot all **24 codex species** hiding near landmarks. Progress saves
  automatically in your browser (New Game / Continue on the title screen).

## The island

14 named landmarks — Gullhaven Harbor, Lantern Lighthouse, Pinewatch
Summit, Steamcat Springs, Old Windmill, Echo Quarry, Kite Festival Field,
Plumfall Orchard, the Great Tide Bell, Sunken Chapel, Mirror Salt Flats,
Starfall Observatory, Reedwhisper Marsh and Moon Ferry Dock — joined by 21
curved roads and 3 rivers with bridges, across harbor town, pine highlands,
salt flats, reed marsh, lighthouse coast, orchard valley, quarry and
festival field. A full tide cycle is 4 minutes (day → dusk → night → dawn);
the HUD clock warns you 15 seconds before the bell flips the map.

## Vehicles

| Vehicle | Strength | Weakness |
| --- | --- | --- |
| 🚲 Pedal Bike | Fast on paths, rings its bell | Slow off-road |
| 🏎 Dune Buggy | Fast everywhere dry, drifts | Bogs down in flooded roads |
| ⛵ Tide Boat | Sails flooded roads & rivers at night | Beached by day |
| 🦋 Moth Glider | Flies over everything | Needs a high launch; stamina clock |

Hitting rocks and trees damages your vehicle — repair kits (**R**) and
workshops fix it. Fuel, stamina and health are on the HUD.

## Controls

- **WASD / arrows** — move / drive / steer · **Shift** — run / boost
- **Space** — brake / handbrake (land the glider)
- **E** — ride, step out, talk, restore bells, workshops
- **F** — photograph · **M** — full map (click to set a waypoint)
- **Tab** — quest log · **C** — codex · **H** — help · **N** — sound on/off
- **Mouse wheel** — zoom · click dialogue and menus

## Tech notes

Plain static files, no build step, no network requests: `game/index.html`
plus eight single-job ES modules under `game/src/` (world data, tide
engine, terrain, sprites, quests, audio, HUD, main loop). The island is
procedurally dressed from a seed (forests, villages, lamps) over a
pre-rendered painted ground; every sprite is drawn in code on canvas 2D;
all music and sound effects are synthesized live with WebAudio.
`node test.mjs` proves the hook in code: landmark/quest/vehicle/ending/
species counts, tide passability flips, and that all 36 quests are
routable on foot, by buggy and by boat, by day and by night.
Serve locally with `node serve.ts`, then open the printed address.
