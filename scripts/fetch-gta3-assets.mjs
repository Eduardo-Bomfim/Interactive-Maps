/**
 * Downloads public-domain (Unlicense) GTA III map tiles & coordinate datasets
 * from `jeanropke/GTA3Map` into local self-hosted directories so AtlasGG never
 * hotlinks external tile servers.
 *
 * Tiles: zoom levels 3, 4, 5, 6 for both `game` (.jpg) and `colorful` (.png).
 * Data:  `collectables.json`, `locations.json`, `en.json` -> normalized TS modules
 *        in `src/games/gta3-de/data/generated-markers.ts`.
 *
 * Usage: node scripts/fetch-gta3-assets.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TILES_ROOT = path.join(ROOT, 'public', 'tiles', 'gta3');
const CACHE_ROOT = path.join(__dirname, '.cache', 'gta3map');
const GENERATED_DIR = path.join(ROOT, 'src', 'games', 'gta3-de', 'data');

const REPO_RAW = 'https://raw.githubusercontent.com/jeanropke/GTA3Map/master';
const REPO_API = 'https://api.github.com/repos/jeanropke/GTA3Map/contents';

const LAYERS = [
  { name: 'game', ext: 'jpg' },
  { name: 'colorful', ext: 'png' },
];
const ZOOMS = [3, 4, 5, 6];
const CONCURRENCY = 12;

const HEADERS = {
  'User-Agent': 'AtlasGG-Asset-Fetcher/0.1 (public-domain self-host)',
};

async function fileExists(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.size > 0;
  } catch {
    return false;
  }
}

async function fetchWithRetry(url, asBinary = false, retries = 3) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      if (asBinary) {
        return Buffer.from(await res.arrayBuffer());
      }
      return await res.text();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 350 * attempt));
      }
    }
  }
  throw lastError;
}

async function runPool(items, concurrency, worker) {
  let index = 0;
  let completed = 0;
  const total = items.length;

  async function next() {
    while (index < total) {
      const current = items[index++];
      await worker(current);
      completed++;
      if (completed % 50 === 0 || completed === total) {
        console.log(`  [${completed}/${total}] tiles processed`);
      }
    }
  }

  const runners = Array.from({ length: Math.min(concurrency, total) }, () => next());
  await Promise.all(runners);
}

/**
 * Classifies Liberty City island from GTA III world coordinates (and exact
 * canonical package index for the border bridge/dam zones).
 * Portland (east): x >= 660 (packages 01-33)
 * Staunton Island (central): -260 <= x < 660 (packages 34-69)
 * Shoreside Vale (west): x < -260 (packages 70-100)
 */
function inferIsland(worldX, worldY, id) {
  if (typeof id === 'string' && id.startsWith('hidden_package_')) {
    const num = Number(id.replace('hidden_package_', ''));
    if (num >= 1 && num <= 33) return 'portland';
    if (num >= 34 && num <= 69) return 'staunton';
    if (num >= 70 && num <= 100) return 'shoreside';
  }
  if (worldX >= 660) return 'portland';
  // Cochrane Dam extends slightly east around y > 200
  if (worldX < -260 || (worldX < -200 && worldY > 150)) return 'shoreside';
  return 'staunton';
}

/**
 * Inverse of jeanropke GTA III transform:
 *   lat = 0.0121 * y - 23.95
 *   lng = 0.012 * x + 24
 */
function mapToWorld(lat, lng) {
  const x = (lng - 24) / 0.012;
  const y = (lat + 23.95) / 0.0121;
  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
  };
}

/**
 * Checks if a coordinate falls inside notable hostile or missable areas
 * after specific story missions.
 */
function getMissableWarning(worldX, worldY, category) {
  if (category === 'safehouses' || category === 'bomb_shops' || category === 'paynsprays' || category === 'ammunations' || category === 'garages') {
    return undefined;
  }
  // Saint Mark's (Portland) — Mafia becomes armed with Shotguns after "Sayonara Salvatore"
  if (worldX >= 1000 && worldX <= 1550 && worldY >= -500 && worldY <= -80) {
    return {
      ptBR: 'Zona hostil (Saint Mark\'s): a Máfia Leone atira com escopetas após a missão "Sayonara Salvatore". Colete antes se possível!',
      en: 'Hostile zone (Saint Mark\'s): Leone Mafia wield shotguns after "Sayonara Salvatore". Collect early if possible!',
    };
  }
  // Chinatown / Portland Harbor (Triads become hostile after "Chinatown Dash" / "Triads and Tribulations")
  if (worldX >= 800 && worldX <= 1150 && worldY >= -1050 && worldY <= -550) {
    return {
      ptBR: 'Atenção (Chinatown): Tríades hostis com pistolas após "Triads and Tribulations".',
      en: 'Caution (Chinatown): Triads become hostile after "Triads and Tribulations".',
    };
  }
  // Cedar Grove (Shoreside Vale) — Colombian Cartel armed with M16/AK-47
  if (worldX <= -550 && worldY >= 120 && worldY <= 480) {
    return {
      ptBR: 'Zona hostil (Cedar Grove): Cartel Colombiano fortemente armado (M16/AK-47). Use carro blindado se disponível.',
      en: 'Hostile zone (Cedar Grove): Heavily armed Colombian Cartel (M16/AK-47). Bring a sturdy vehicle.',
    };
  }
  return undefined;
}

const TRANSLATIONS_PT = {
  hidden_packages: (n) => `Pacote Oculto #${n}`,
  rampage: (n, alt) => `Rampage #${n}${alt ? ' (Spawn Alternativo)' : ''}`,
  unique_stunt: (n) => `Salto Único #${n}`,
  challanges: (n) => `Desafio #${n}`,
  health: (n) => `Coração de Vida #${n}`,
  bodyarmour: (n) => `Colete Balístico #${n}`,
  bribe: (n) => `Suborno Policial #${n}`,
  adrenaline: (n) => `Adrenalina #${n}`,
  safehouses: (n) => `Esconderijo #${n}`,
  bomb_shops: (n) => `Oficina de Bombas #${n}`,
  ammunations: (n) => `Ammu-Nation #${n}`,
  paynsprays: (n) => `Pay 'n' Spray #${n}`,
  garages: (n) => `Garagem Import/Export #${n}`,
  ak47: (n) => `AK-47 #${n}`,
  baseball_bat: (n) => `Taco de Beisebol #${n}`,
  flame_thrower: (n) => `Lança-Chamas #${n}`,
  m16: (n) => `M16 #${n}`,
  molotov: (n) => `Coquetel Molotov #${n}`,
  pistol: (n) => `Pistola #${n}`,
  rocket_launcher: (n) => `Lança-Foguetes #${n}`,
  shotgun: (n) => `Escopeta #${n}`,
  sniper_rifle: (n) => `Rifle Sniper #${n}`,
  uzi: (n) => `Uzi #${n}`,
};

const TRANSLATIONS_EN = {
  hidden_packages: (n) => `Hidden Package #${n}`,
  rampage: (n, alt) => `Rampage #${n}${alt ? ' (Alternate Trigger)' : ''}`,
  unique_stunt: (n) => `Unique Stunt Jump #${n}`,
  challanges: (n) => `Challenge #${n}`,
  health: (n) => `Health Pickup #${n}`,
  bodyarmour: (n) => `Body Armor #${n}`,
  bribe: (n) => `Police Bribe #${n}`,
  adrenaline: (n) => `Adrenaline Pill #${n}`,
  safehouses: (n) => `Safehouse #${n}`,
  bomb_shops: (n) => `8-Ball Bomb Shop #${n}`,
  ammunations: (n) => `Ammu-Nation #${n}`,
  paynsprays: (n) => `Pay 'n' Spray #${n}`,
  garages: (n) => `Import/Export Garage #${n}`,
  ak47: (n) => `AK-47 #${n}`,
  baseball_bat: (n) => `Baseball Bat #${n}`,
  flame_thrower: (n) => `Flamethrower #${n}`,
  m16: (n) => `M16 #${n}`,
  molotov: (n) => `Molotov Cocktail #${n}`,
  pistol: (n) => `Pistol #${n}`,
  rocket_launcher: (n) => `Rocket Launcher #${n}`,
  shotgun: (n) => `Shotgun #${n}`,
  sniper_rifle: (n) => `Sniper Rifle #${n}`,
  uzi: (n) => `Uzi #${n}`,
};

const CHALLENGE_NAMES = {
  challange_1: { ptBR: 'Patriot Playground (Off-Road)', en: 'Patriot Playground (Off-Road)' },
  challange_2: { ptBR: 'A Ride in the Park (Off-Road)', en: 'A Ride in the Park (Off-Road)' },
  challange_3: { ptBR: 'Multistorey Mayhem (Off-Road)', en: 'Multistorey Mayhem (Off-Road)' },
  challange_4: { ptBR: 'Gripped! (Off-Road)', en: 'Gripped! (Off-Road)' },
  challange_5: { ptBR: 'Diablo Destruction (RC Toyz)', en: 'Diablo Destruction (RC Toyz)' },
  challange_6: { ptBR: 'Mafia Massacre (RC Toyz)', en: 'Mafia Massacre (RC Toyz)' },
  challange_7: { ptBR: 'Casino Calamity (RC Toyz)', en: 'Casino Calamity (RC Toyz)' },
  challange_8: { ptBR: 'Rumpo Rampage (RC Toyz)', en: 'Rumpo Rampage (RC Toyz)' },
};

const GARAGE_NAMES = {
  garage_1: { ptBR: 'Guindaste de Emergência (Portland Docks)', en: 'Emergency Vehicle Crane (Portland Docks)' },
  garage_2: { ptBR: 'Garagem Import/Export (Portland Harbor)', en: 'Import/Export Garage (Portland Harbor)' },
  garage_3: { ptBR: 'Garagem Import/Export (Shoreside Vale)', en: 'Import/Export Garage (Shoreside Vale)' },
};

const SAFEHOUSE_NAMES = {
  safehouse_1: { ptBR: 'Esconderijo — Red Light District (Portland)', en: 'Safehouse — Red Light District (Portland)' },
  safehouse_2: { ptBR: 'Esconderijo — Belleville Park (Staunton)', en: 'Safehouse — Belleville Park (Staunton)' },
  safehouse_3: { ptBR: 'Esconderijo — Wichita Gardens (Shoreside)', en: 'Safehouse — Wichita Gardens (Shoreside)' },
};

function cleanDesc(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function downloadTiles() {
  console.log('1/2 Fetching tile lists and downloading GTA III tiles (zooms 3–6)...');
  const jobs = [];

  for (const layer of LAYERS) {
    for (const zoom of ZOOMS) {
      const apiUrl = `${REPO_API}/assets/maps/base/${layer.name}/${zoom}`;
      const listJson = await fetchWithRetry(apiUrl, false);
      const entries = JSON.parse(listJson);
      const destDir = path.join(TILES_ROOT, layer.name, String(zoom));
      await fs.mkdir(destDir, { recursive: true });

      for (const entry of entries) {
        if (entry.type === 'file' && entry.name.endsWith(`.${layer.ext}`)) {
          jobs.push({
            url: `${REPO_RAW}/assets/maps/base/${layer.name}/${zoom}/${entry.name}`,
            dest: path.join(destDir, entry.name),
          });
        }
      }
    }
  }

  let downloaded = 0;
  let skipped = 0;
  await runPool(jobs, CONCURRENCY, async (job) => {
    if (await fileExists(job.dest)) {
      skipped++;
      return;
    }
    const buf = await fetchWithRetry(job.url, true);
    await fs.writeFile(job.dest, buf);
    downloaded++;
  });

  console.log(`  Done! Total: ${jobs.length} tiles (downloaded: ${downloaded}, cached: ${skipped}).`);
}

async function downloadAndNormalizeData() {
  console.log('2/2 Downloading & normalizing GTA III JSON data...');
  await fs.mkdir(CACHE_ROOT, { recursive: true });
  await fs.mkdir(GENERATED_DIR, { recursive: true });

  const [collectablesText, locationsText, enText] = await Promise.all([
    fetchWithRetry(`${REPO_RAW}/data/base/collectables.json`, false),
    fetchWithRetry(`${REPO_RAW}/data/base/locations.json`, false),
    fetchWithRetry(`${REPO_RAW}/langs/en.json`, false),
  ]);

  await Promise.all([
    fs.writeFile(path.join(CACHE_ROOT, 'collectables.json'), collectablesText),
    fs.writeFile(path.join(CACHE_ROOT, 'locations.json'), locationsText),
    fs.writeFile(path.join(CACHE_ROOT, 'en.json'), enText),
  ]);

  const collectables = JSON.parse(collectablesText);
  const locations = JSON.parse(locationsText);
  const langEn = JSON.parse(enText);

  const markers = [];

  for (const group of collectables) {
    const key = group.key;
    group.locations.forEach((loc, idx) => {
      const id = loc.key || `${key}_${idx + 1}`;
      const isAltRampage = key === 'rampage' && id.endsWith('_f');
      const pairBaseId = key === 'rampage' ? id.replace(/_f$/, '') : undefined;
      const numMatch = (pairBaseId || id).match(/(\d+)$/);
      const num = numMatch ? Number(numMatch[1]) : idx + 1;
      const lat = Number(loc.x);
      const lng = Number(loc.y);
      const world = mapToWorld(lat, lng);
      const island = inferIsland(world.x, world.y, id);

      const descEn = cleanDesc(
        langEn[`map.${key}.${id}.desc`] ||
        (pairBaseId ? langEn[`map.${key}.${pairBaseId}.desc`] : '') ||
        langEn[`map.${key}.desc`] ||
        langEn[`${id}.desc`] ||
        langEn[`${pairBaseId}.desc`] ||
        langEn[`${key}.desc`] ||
        ''
      );

      let titlePt = TRANSLATIONS_PT[key] ? TRANSLATIONS_PT[key](num, isAltRampage) : id;
      let titleEn = TRANSLATIONS_EN[key] ? TRANSLATIONS_EN[key](num, isAltRampage) : id;

      if (key === 'challanges' && CHALLENGE_NAMES[id]) {
        titlePt = CHALLENGE_NAMES[id].ptBR;
        titleEn = CHALLENGE_NAMES[id].en;
      }

      const missableWarning = getMissableWarning(world.x, world.y, key);

      const marker = {
        id,
        category: key === 'challanges' ? 'challenges' : key,
        group: key === 'hidden_packages' || key === 'rampage' || key === 'unique_stunt'
          ? 'collectibles'
          : key === 'challanges'
            ? 'challenges'
            : 'pickups',
        island,
        lat,
        lng,
        worldX: world.x,
        worldY: world.y,
        title: { ptBR: titlePt, en: titleEn },
        description: {
          ptBR: descEn || `Localização em ${island === 'portland' ? 'Portland' : island === 'staunton' ? 'Staunton Island' : 'Shoreside Vale'}.`,
          en: descEn || `Located in ${island === 'portland' ? 'Portland' : island === 'staunton' ? 'Staunton Island' : 'Shoreside Vale'}.`,
        },
        trackable: true,
        ...(pairBaseId ? { pairId: pairBaseId, isAltSpawn: isAltRampage } : {}),
        ...(missableWarning ? { missableWarning } : {}),
      };

      markers.push(marker);
    });
  }

  for (const section of locations) {
    const isWeapons = section.category === 'weapons';
    for (const sub of section.data) {
      const key = sub.key;
      sub.locations.forEach((loc, idx) => {
        const id = loc.text || `${key}_${idx + 1}`;
        const num = idx + 1;
        const lat = Number(loc.x);
        const lng = Number(loc.y);
        const world = mapToWorld(lat, lng);
        const island = inferIsland(world.x, world.y, id);

        let titlePt = TRANSLATIONS_PT[key] ? TRANSLATIONS_PT[key](num) : id;
        let titleEn = TRANSLATIONS_EN[key] ? TRANSLATIONS_EN[key](num) : id;

        if (key === 'garages' && GARAGE_NAMES[id]) {
          titlePt = GARAGE_NAMES[id].ptBR;
          titleEn = GARAGE_NAMES[id].en;
        } else if (key === 'safehouses' && SAFEHOUSE_NAMES[id]) {
          titlePt = SAFEHOUSE_NAMES[id].ptBR;
          titleEn = SAFEHOUSE_NAMES[id].en;
        }

        const descEn = cleanDesc(langEn[`${id}.desc`] || langEn[`${key}.desc`] || '');

        markers.push({
          id,
          category: isWeapons ? 'weapons' : key,
          subcategory: isWeapons ? key : undefined,
          group: 'services',
          island,
          lat,
          lng,
          worldX: world.x,
          worldY: world.y,
          title: { ptBR: titlePt, en: titleEn },
          description: {
            ptBR: descEn || `${titlePt} em ${island === 'portland' ? 'Portland' : island === 'staunton' ? 'Staunton Island' : 'Shoreside Vale'}.`,
            en: descEn || `${titleEn} in ${island === 'portland' ? 'Portland' : island === 'staunton' ? 'Staunton Island' : 'Shoreside Vale'}.`,
          },
          trackable: key === 'garages',
          ...(key === 'garages' ? { garageId: id } : {}),
        });
      });
    }
  }

  const tsContent = `// AUTO-GENERATED by scripts/fetch-gta3-assets.mjs
// Source: jeanropke/GTA3Map (The Unlicense / Public Domain)
import type { MarkerDefinition } from '@/core/types/game';

export const GTA3_MARKERS: readonly MarkerDefinition[] = ${JSON.stringify(markers, null, 2)} as const;
`;

  const outPath = path.join(GENERATED_DIR, 'generated-markers.ts');
  await fs.writeFile(outPath, tsContent, 'utf-8');
  console.log(`  Generated ${markers.length} normalized markers -> ${path.relative(ROOT, outPath)}`);

  const byIsland = markers.reduce((acc, m) => {
    acc[m.island] = (acc[m.island] || 0) + 1;
    return acc;
  }, {});
  const pkgByIsland = markers
    .filter((m) => m.category === 'hidden_packages')
    .reduce((acc, m) => {
      acc[m.island] = (acc[m.island] || 0) + 1;
      return acc;
    }, {});
  console.log('  Island distribution (all):', byIsland);
  console.log('  Hidden Packages by island:', pkgByIsland);
}

async function main() {
  await downloadTiles();
  await downloadAndNormalizeData();
}

main().catch((err) => {
  console.error('Asset fetch failed:', err);
  process.exit(1);
});
