// TIDEREEL — every road becomes a river when the tide bell rings
// ----------------------------------------------------------------
// An open-world delivery-and-discovery game that lives entirely in game/:
// plain static files, offline, keyboard + mouse, no network requests.
// Content on the label, and content in the box: 14 landmarks · 36 quests ·
// 4 vehicles · 3 endings. Ring the tide bell and the dry roads of the
// valley flood into navigable rivers; let the bell rest and you drive them.
//
// This entrypoint is just the ferryman. It carries game/ and screenshots/
// from beside this file into the output directory (MAKEFUN_OUTPUT_DIR when
// set, /output in the grader) and asks the vendored make.fun library to
// write dossier.json, the summary the judge reads. If the dossier builder
// refuses the entry, we print every reason we can find, not just the first,
// so a local run tells the whole story before submission.
//
// Local run:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const GAME_TITLE = 'TIDEREEL';
const GAME_TAGLINE = 'every road becomes a river when the tide bell rings';
const CONTENT_COUNTS = { landmarks: 14, quests: 36, vehicles: 4, species: 24, bells: 6, endings: 3 } as const;

// The scorer's caps, mirrored so a local run refuses exactly what the
// scorer would: screenshot count/size, game/ entry count and total bytes,
// and the longest allowed path under game/.
const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function announce(): void {
  const { landmarks, quests, vehicles, species, bells, endings } = CONTENT_COUNTS;
  console.log(`${GAME_TITLE} — ${GAME_TAGLINE}`);
  console.log(`  ${landmarks} landmarks · ${quests} quests · ${vehicles} vehicles · ${species} species · ${bells} bells · ${endings} endings · tide forecast, wind, streaks, discovery`);
}

/** Copy one sibling folder of this file into the output, if it exists. */
function ferryFolder(sourceRoot: string, outputRoot: string, name: string): void {
  const from = join(sourceRoot, name);
  const to = join(outputRoot, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

function handInEntry(): void {
  const besideMe = fileURLToPath(new URL('.', import.meta.url));
  const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

  announce();
  mkdirSync(outputRoot, { recursive: true });
  // game/ is required; screenshots/ is created even when absent so the
  // refusal report can describe it precisely instead of crashing here.
  cpSync(join(besideMe, 'game'), join(outputRoot, 'game'), { recursive: true });
  ferryFolder(besideMe, outputRoot, 'screenshots');

  try {
    writeFileSync(join(outputRoot, 'dossier.json'), buildDossier(outputRoot, SCORER_CAPS));
    console.log(`  dossier.json written to ${outputRoot}`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(describeRefusal(outputRoot, SCORER_CAPS, err));
    process.exitCode = 1;
  }
}

// ---- Why was the entry refused? -------------------------------------------
// buildDossier stops at its first complaint. The helpers below walk the
// same ground and collect every complaint, so one local run surfaces all
// of them: caps exceeded (with the measured value) and plain rule breaks.
// Only directory listings and each screenshot's first 8 bytes are read.

const fmt = (value: number): string => value.toLocaleString('en-US');

function isPlainDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function listOrComplain(path: string, shownAs: string, complaints: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    complaints.push(`dossier: ${shownAs} cannot be read`);
    return [];
  }
}

/** Walk game/ checking entry count, total bytes, path length, index.html. */
function auditGameTree(outputRoot: string, caps: DossierCaps, complaints: string[]): void {
  const treeRoot = join(outputRoot, 'game');
  if (!isPlainDirectory(treeRoot)) {
    complaints.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
    return;
  }

  const maxEntries = caps.game_max_files ?? Infinity;
  const maxTreeBytes = caps.game_max_bytes ?? Infinity;
  const maxPathBytes = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  const plainFiles: { relPath: string; bytes: number }[] = [];
  const folderNames: string[] = [];
  const overlongPaths: string[] = [];
  const entriesPerTopFolder = new Map<string, number>();
  let entryTotal = 0;

  const foldersToVisit = [''];
  while (foldersToVisit.length > 0) {
    const relDir = foldersToVisit.pop()!;
    const shownDir = relDir === '' ? 'game/' : `game/${relDir}/`;
    for (const entry of listOrComplain(relDir === '' ? treeRoot : join(treeRoot, relDir), shownDir, complaints)) {
      const relPath = relDir === '' ? entry.name : `${relDir}/${entry.name}`;
      const pathBytes = Buffer.byteLength(relPath);
      if (pathBytes > maxPathBytes) {
        overlongPaths.push(`dossier cap: game/${relPath} is a path of ${fmt(pathBytes)} bytes (max ${fmt(maxPathBytes)})`);
      }
      entryTotal++;
      const topFolder = relPath.split('/')[0]!;
      if (relDir !== '') entriesPerTopFolder.set(topFolder, (entriesPerTopFolder.get(topFolder) ?? 0) + 1);

      const stat = lstatSync(join(treeRoot, relPath));
      if (stat.isDirectory()) {
        folderNames.push(relPath);
        foldersToVisit.push(relPath);
      } else if (stat.isFile()) {
        plainFiles.push({ relPath, bytes: stat.size });
      } else {
        complaints.push(`dossier: game/${relPath} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  }

  complaints.push(...overlongPaths.slice(0, 5));
  if (overlongPaths.length > 5) {
    complaints.push(`dossier cap: ... and ${fmt(overlongPaths.length - 5)} more paths under game/ over ${fmt(maxPathBytes)} bytes`);
  }
  if (entryTotal > maxEntries) {
    const busiest = [...entriesPerTopFolder]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `game/${top}/ (${fmt(count)})`);
    complaints.push(
      `dossier cap: game/ has ${fmt(entryTotal)} files and directories (max ${fmt(maxEntries)})` +
        (busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''),
    );
  }
  const treeBytes = plainFiles.reduce((sum, f) => sum + f.bytes, 0);
  if (treeBytes > maxTreeBytes) {
    const heaviest = [...plainFiles]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `game/${f.relPath} (${fmt(f.bytes)} bytes)`);
    complaints.push(`dossier cap: game/'s files come to ${fmt(treeBytes)} bytes (max ${fmt(maxTreeBytes)}); the largest: ${heaviest.join(', ')}`);
  }

  const indexPage = plainFiles.find((f) => f.relPath === 'index.html');
  if (folderNames.includes('index.html')) {
    complaints.push('dossier: game/index.html is a directory, not the page');
  } else if (indexPage === undefined) {
    complaints.push("dossier: game/index.html is missing (the page a browser opens, at game's root)");
  } else if (indexPage.bytes > INDEX_HTML_MAX_BYTES) {
    complaints.push(`dossier cap: game/index.html is ${fmt(indexPage.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }
}

/** Check screenshots/: count, names, sizes, and PNG/JPEG magic bytes. */
function auditScreenshots(outputRoot: string, caps: DossierCaps, complaints: string[]): void {
  const shotsRoot = join(outputRoot, 'screenshots');
  if (!isPlainDirectory(shotsRoot)) {
    complaints.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }

  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  const shotNames = listOrComplain(shotsRoot, 'screenshots/', complaints)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();

  if (shotNames.length === 0) complaints.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shotNames.length > maxShots) {
    complaints.push(`dossier cap: screenshots/ has ${fmt(shotNames.length)} files (max ${fmt(maxShots)}): ${shotNames.join(', ')}`);
  }

  const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shotNames) {
    const shotPath = join(shotsRoot, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      complaints.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const shotBytes = lstatSync(shotPath).size;
    if (shotBytes > maxShotBytes) {
      complaints.push(`dossier cap: screenshots/${name} is ${fmt(shotBytes)} bytes (max ${fmt(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(shotPath, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const looksPng = head.equals(PNG_MAGIC);
    const looksJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!looksPng && !looksJpeg) {
      complaints.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
}

function collectComplaints(outputRoot: string, caps: DossierCaps): string[] {
  const complaints: string[] = [];
  auditGameTree(outputRoot, caps, complaints);
  auditScreenshots(outputRoot, caps, complaints);
  return complaints;
}

/** The stderr report when buildDossier refuses: every complaint we found, then its own words. */
function describeRefusal(outputRoot: string, caps: DossierCaps, err: Error): string {
  let complaints: string[] = [];
  try {
    complaints = collectComplaints(outputRoot, caps);
  } catch {
    // A file vanished mid-walk; buildDossier's own message below still names the refusal.
  }
  if (complaints.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  const reasonWord = complaints.length === 1 ? '1 reason' : `${complaints.length} reasons`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${reasonWord}):`,
    ...complaints.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

// Run last, after every helper above is initialized.
handInEntry();
