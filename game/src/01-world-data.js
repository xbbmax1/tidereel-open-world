// 01-world-data.js — the whole island on paper: 14 landmarks, the road graph,
// 3 rivers, 36 quests, 24 codex species, 4 vehicles, 3 endings. Pure data, no DOM,
// so Node tests can import it and prove the quantified hook is true in code.

export const WORLD = { w: 5200, h: 3800, name: 'Tidereel Isle' };
export const HOOK = '14 landmarks · 36 quests · 4 vehicles · 24 species · 6 bells · 3 endings · 1 drowning map';

// id, name, x, y, icon, biome, keeper (named NPC), blurb
export const LANDMARKS = [
  { id:'harbor',    name:'Gullhaven Harbor',   x:980,  y:2720, icon:'⚓', biome:'harbor',   npc:'Postmaster Brine', blurb:'Salt, rope and every letter on the isle.' },
  { id:'lighthouse',name:'Lantern Lighthouse', x:650,  y:3040, icon:'🗼', biome:'coast',    npc:'Keeper Wren',      blurb:'Its beam counts the tide so you don\u2019t have to.' },
  { id:'pinewatch', name:'Pinewatch Summit',   x:1250, y:820,  icon:'🌲', biome:'pine',     npc:'Ranger Moss',      blurb:'Pines, thin air, and the best glider launch.' },
  { id:'springs',   name:'Steamcat Springs',   x:2020, y:640,  icon:'♨',  biome:'pine',     npc:'Auntie Steam',     blurb:'Soak. Heal. Smell faintly of dumplings.' },
  { id:'windmill',  name:'Old Windmill',       x:1380, y:1780, icon:'✿',  biome:'meadow',   npc:'Miller Poppy',     blurb:'Grinds flour by day, secrets by night.' },
  { id:'quarry',    name:'Echo Quarry',        x:2780, y:1120, icon:'⛏',  biome:'quarry',   npc:'Foreman Flint',    blurb:'Shout once, hear it back three times.' },
  { id:'festival',  name:'Kite Festival Field',x:2680, y:1980, icon:'🪁', biome:'festival', npc:'Kitemaster Juno',  blurb:'A hundred kites, one very smug cat.' },
  { id:'orchard',   name:'Plumfall Orchard',   x:2620, y:2880, icon:'🍑', biome:'orchard',  npc:'Orchardist Plum',  blurb:'Plums fall. Couriers duck. Tradition.' },
  { id:'belltower', name:'Great Tide Bell',    x:3560, y:1920, icon:'🔔', biome:'meadow',   npc:'Bellkeeper Ora',   blurb:'When it rings, the island rearranges itself.' },
  { id:'chapel',    name:'Sunken Chapel',      x:3940, y:1700, icon:'⛪', biome:'marsh',    npc:'Sister Reed',      blurb:'Half drowned, wholly unbothered.' },
  { id:'saltflats', name:'Mirror Salt Flats',  x:4140, y:830,  icon:'◇',  biome:'salt',     npc:'Salter Vey',       blurb:'The sky, but crunchier underfoot.' },
  { id:'observatory',name:'Starfall Observatory',x:4480,y:1420, icon:'🔭', biome:'pine',     npc:'Dr. Comet',        blurb:'Charts stars and, lately, suspicious tides.' },
  { id:'marsh',     name:'Reedwhisper Marsh',  x:4320, y:2920, icon:'🌾', biome:'marsh',    npc:'Ferryman Sedge',   blurb:'The reeds gossip. Mostly about you.' },
  { id:'ferry',     name:'Moon Ferry Dock',    x:3320, y:3320, icon:'⛵', biome:'coast',    npc:'Captain Lumen',    blurb:'One ferry. No timetable. All vibes.' },
];
export const LM = Object.fromEntries(LANDMARKS.map(l => [l.id, l]));

// Road graph edges (landmark ids). Polylines are curved in 03-terrain.js.
export const ROAD_EDGES = [
  ['harbor','lighthouse'],['harbor','windmill'],['harbor','orchard'],
  ['windmill','pinewatch'],['windmill','festival'],['pinewatch','springs'],
  ['springs','quarry'],['quarry','festival'],['quarry','saltflats'],
  ['festival','orchard'],['festival','belltower'],['orchard','ferry'],
  ['belltower','chapel'],['belltower','marsh'],['chapel','observatory'],
  ['saltflats','observatory'],['chapel','marsh'],['marsh','ferry'],
  ['orchard','belltower'],['windmill','quarry'],['ferry','belltower'],
];

// Rivers run downhill to the sea. By day they are shallow fords; at night the
// tide fills them deep — and their beds become dry shortcuts when roads drown.
// (The fiction: the bell trades water between roads and rivers. Couriers adapt.)
export const RIVERS = [
  { name:'Pinewater', pts:[[1250,820],[1650,1250],[1500,1750],[1750,2350],[1600,3000],[1750,3560]] },
  { name:'Echo Run',  pts:[[2780,1120],[3050,1600],[2950,2150],[3200,2700],[3320,3320]] },
  { name:'Reedwater', pts:[[4480,1420],[4200,1950],[4450,2500],[4320,2920],[4150,3500]] },
];

// Six lesser tide bells to restore; the seventh is the Great Bell itself.
export const BELLS = ['lighthouse','pinewatch','windmill','quarry','chapel','marsh'];
export const WORKSHOPS = ['harbor','quarry','festival'];

export const VEHICLES = [
  { id:'bike',   name:'Pedal Bike',  icon:'🚲', top:330, accel:260, grip:2.6, kind:'land',  blurb:'Fast on paths. Bell included. Dignity optional.' },
  { id:'buggy',  name:'Dune Buggy',  icon:'🚗',  top:470, accel:330, grip:1.7, kind:'land',  blurb:'Drifts like a rumor. Bogs down in floodwater.' },
  { id:'boat',   name:'Tide Boat',    icon:'⛵', top:400, accel:220, grip:1.4, kind:'water', blurb:'Sails flooded roads at night. Beached by day.' },
  { id:'glider', name:'Moth Glider',  icon:'🦋', top:520, accel:180, grip:1.1, kind:'air',   blurb:'Launch from high places. Land anywhere, gracefully-ish.' },
];
// Where each vehicle waits at game start (near landmarks, so discovery teaches routes).
export const VEHICLE_HOME = { bike:[1120,2620], buggy:[2520,2100], boat:[830,2920], glider:[1330,900] };

export const ENDINGS = [
  { id:'ring',  title:'Ring the Great Bell',    text:'You ring the Great Bell at full tide. Roads and rivers trade places one last time — then settle, half and half, forever. Couriers now carry both a map and a tide chart, and argue happily about which is lying.' },
  { id:'sail',  title:'Sail Beyond the Map',    text:'You load the tide boat with plums, letters and one (1) brave scarf, and sail off the edge of the chart. The island keeps drowning politely behind you. Somewhere ahead: a shore that has never heard a bell.' },
  { id:'stay',  title:'Stay and Keep the Light',text:'You take the lighthouse key from Keeper Wren, who retires to the springs immediately. Every night your beam sweeps the flooded roads, guiding boats home. The cats of Gullhaven leave fish on your step. You are, officially, the tide now.' },
];

// 24 codex species: name, kind, home landmark, offset, colour, note.
export const SPECIES = [
  ['Lantern Koi','fish','harbor',-140,120,'#ffb347','Glows when the tide turns.'],
  ['Harbor Seal Pup','mammal','harbor',180,150,'#9db4c0','Naps on warm crates.'],
  ['Beam Moth','insect','lighthouse',90,-80,'#f6e7b2','Orbits the lamp, dizzy with joy.'],
  ['Cliff Puffin','bird','lighthouse',-120,60,'#f2f2f2','Beak like a sunset.'],
  ['Pine Marten','mammal','pinewatch',150,90,'#a9744f','Steals one glove per winter.'],
  ['Summit Jay','bird','pinewatch',-160,-60,'#5b8dd9','Shouts the weather before it happens.'],
  ['Steam Frog','amphibian','springs',110,80,'#8fd18b','Sauna enthusiast.'],
  ['Dumpling Snail','insect','springs',-130,110,'#e8cfa8','Slow. Steamed. Content.'],
  ['Wheat Hamster','mammal','windmill',140,120,'#e6c07a','Cheeks: 40% of body mass.'],
  ['Mill Owl','bird','windmill',-90,-140,'#b08968','Judges your parking.'],
  ['Echo Bat','mammal','quarry',170,-70,'#8d7fb8','Hears itself think.'],
  ['Crystal Newt','amphibian','quarry',-150,130,'#7fd4c1','Sparkles, inconveniently.'],
  ['Kite Swallow','bird','festival',200,-120,'#6fb7e8','Races kites. Wins.'],
  ['Confetti Beetle','insect','festival',-190,90,'#e87fb0','A walking celebration.'],
  ['Plum Fox','mammal','orchard',160,140,'#e08a4c','Smells like jam.'],
  ['Orchard Bee','insect','orchard',-170,-90,'#f2c94c','Unionized. Fair wages in nectar.'],
  ['Bell Sparrow','bird','belltower',120,-150,'#c9a86a','Nests inside the Great Bell. Loudly.'],
  ['Tide Crab','crustacean','belltower',-180,160,'#e06c5a','Walks sideways, arrives on time.'],
  ['Chapel Heron','bird','chapel',150,110,'#b8c9d4','Stands like a sermon.'],
  ['Mirror Shrimp','crustacean','saltflats',-160,90,'#f4e3c2','Invisible on salt. Smug about it.'],
  ['Salt Crane','bird','saltflats',190,-80,'#ffffff','Reflects twice: sky and flat.'],
  ['Comet Moth','insect','observatory',130,-110,'#a8c8f0','Only out on meteor nights.'],
  ['Reed Otter','mammal','marsh',-170,120,'#9a7b5f','Ferries frogs for fun.'],
  ['Moon Jelly','jellyfish','ferry',150,130,'#c8b8f0','Drifts in on the night tide.'],
].map((s,i)=>({ id:'sp'+i, name:s[0], kind:s[1], home:s[2], dx:s[3], dy:s[4], color:s[5], note:s[6] }));

// 36 quests = 12 story deliveries + 12 photo tasks + 12 timed races/rescues.
// Story: [title, from, to, giverLine, receiverLine, shells]
const STORY = [
  ['A Letter That Smells of Salt','harbor','lighthouse','Brine: “For Wren. Don\u2019t read it. It\u2019s mostly weather.”','Wren: “Rain Thursday. He always writes rain.”',40],
  ['Flour for the Festival','windmill','festival','Poppy: “Festival buns wait for no tide.”','Juno: “You\u2019re just in time. The kites are hungry.”',45],
  ['The Ranger\u2019s Lost Map','pinewatch','springs','Moss: “Take my map to Auntie. I navigate by vibes now.”','Auntie: “Vibes. That explains the cliff incident.”',45],
  ['A Pickaxe, Polished','quarry','harbor','Flint: “Brine ordered this. Said it was for opening letters.”','Brine: “Big letters. Harbor business.”',55],
  ['Plums for the Keeper','orchard','lighthouse','Plum: “Wren\u2019s plum ration. She counts them, mind.”','Wren: “Eleven… twelve. Good courier.”',60],
  ['Salt for the Springs','saltflats','springs','Vey: “Bath salts. The crunchy kind.”','Auntie: “Crunchy baths build character.”',65],
  ['The Observatory\u2019s Lens','harbor','observatory','Brine: “Glass, fragile, expensive. No pressure.”','Dr. Comet: “Not a scratch. The stars approve.”',80],
  ['A Bell Rope, Braided','festival','belltower','Juno: “Ora needs a new rope before the big ring.”','Ora: “Feel that? The bell is listening already.”',70],
  ['Reeds for the Chapel Roof','marsh','chapel','Sedge: “Sister Reed, ironically, needs reeds.”','Sister Reed: “The roof leaks in harmony now.”',70],
  ['The Ferry\u2019s Lantern Oil','orchard','ferry','Plum: “Captain Lumen burns through oil like gossip.”','Lumen: “A lit ferry is a found ferry.”',75],
  ['Echo Stones for Juno','quarry','festival','Flint: “These hum when kites pass. Juno insists.”','Juno: “Hear that? The sky is tuning itself.”',85],
  ['The Last Letter','belltower','harbor','Ora: “One letter, for everyone. Carry it home, courier.”','Brine: “To Gullhaven, from the tide itself…”',120],
];
// Photo: [title, landmark, subject, shells]
const PHOTO = [
  ['First Light on the Beam','lighthouse','the lighthouse at dawn',35],
  ['Pines Above the Clouds','pinewatch','the pine sea from the summit',40],
  ['Steam and Silence','springs','the springs in morning mist',35],
  ['The Mill at Golden Hour','windmill','the windmill sails',35],
  ['Echoes You Can See','quarry','the quarry terraces',45],
  ['A Hundred Kites','festival','the festival sky',45],
  ['Plumfall, Literally','orchard','plums mid-fall',40],
  ['The Bell That Moves Water','belltower','the Great Tide Bell',55],
  ['Half-Drowned, Wholly Calm','chapel','the sunken chapel',50],
  ['Sky, Twice','saltflats','the mirror flats',55],
  ['Where Stars Land','observatory','the observatory dome',60],
  ['Reeds at Dusk','marsh','the whispering reeds',50],
];
// Race/rescue: [title, from, to, parSeconds, shells, flavour]
const RACE = [
  ['Beat Vex to the Mill','harbor','windmill',95,60,'Vex the rival courier is already stretching.'],
  ['Hot Soup, Cold Tide','springs','festival',110,65,'Soup must arrive hot. The tide has other plans.'],
  ['Rescue: Kite in a Pine','festival','pinewatch',130,70,'A prize kite is treed. Juno is inconsolable.'],
  ['Beat Vex to the Quarry','festival','quarry',90,65,'Vex took the ridge road. Out-route her.'],
  ['Medicine for the Marsh','harbor','marsh',170,90,'Sedge\u2019s cough medicine. Night roads may help.'],
  ['Rescue: Stranded Salter','saltflats','observatory',100,70,'Vey\u2019s cart bogged down. Bring a rope and optimism.'],
  ['Beat Vex to the Ferry','orchard','ferry',85,60,'Last ferry, first bragging rights.'],
  ['Eggs, Unbroken','orchard','harbor',120,75,'Twelve eggs. Zero may break. The buggy is… a choice.'],
  ['Rescue: Chapel Bell Ringer','belltower','chapel',95,70,'The ringer is stuck by floodwater. Boat weather.'],
  ['Beat Vex Across the Flats','quarry','saltflats',115,80,'Flat, white, nowhere to hide.'],
  ['Lanterns Before Dark','harbor','lighthouse',80,65,'Light the point before the tide turns.'],
  ['The Grand Courier Run','lighthouse','observatory',240,150,'Coast to stars, one satchel, no excuses.'],
];

export const QUESTS = [
  ...STORY.map((q,i)=>({ id:'story'+i, type:'story', title:q[0], from:q[1], to:q[2], give:q[3], done:q[4], reward:q[5] })),
  ...PHOTO.map((q,i)=>({ id:'photo'+i, type:'photo', title:q[0], from:q[1], to:q[1], subject:q[2], reward:q[3] })),
  ...RACE.map((q,i)=>({ id:'race'+i, type:'race', title:q[0], from:q[1], to:q[2], par:q[3], reward:q[4], flavour:q[5] })),
];

export const UPGRADES = [
  { id:'engine', name:'Engine & Legs', icon:'⚙', blurb:'+12% land speed per level', max:3, cost:[60,110,180] },
  { id:'sails',  name:'Tide Sails',    icon:'⛵', blurb:'+14% boat speed per level', max:3, cost:[60,110,180] },
  { id:'wings',  name:'Moth Wings',    icon:'🦋', blurb:'+30% glide stamina per level', max:3, cost:[60,110,180] },
  { id:'lantern',name:'Courier Lantern',icon:'🏮',blurb:'Bigger light pool at night', max:3, cost:[50,90,150] },
];
