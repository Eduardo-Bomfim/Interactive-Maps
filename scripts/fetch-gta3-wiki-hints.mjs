/**
 * Fetches CC-BY-SA 3.0 location hints, 640px GTA Wiki thumbnails, and reference
 * links from the public GTA Wiki MediaWiki API (`gta.fandom.com/api.php`) for
 * ALL 308 GTA III markers (100 Hidden Packages, 40 Rampages, 20 Unique Stunt
 * Jumps, 8 Challenges, 37 Health, 22 Body Armor, 25 Police Bribes, 14 Adrenaline,
 * 27 Weapons, 3 Safehouses, 3 Bomb Shops, 3 Ammu-Nations, 3 Pay 'n' Sprays,
 * 3 Garages).
 *
 * Also supports optional local self-hosted screenshots placed in
 * `public/screenshots/gta3/<category>/<markerId>.(webp|jpg|jpeg|png)`.
 *
 * Usage: node scripts/fetch-gta3-wiki-hints.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MARKERS_PATH = path.join(ROOT, 'src', 'games', 'gta3-de', 'data', 'generated-markers.ts');
const OUT_TS_PATH = path.join(ROOT, 'src', 'games', 'gta3-de', 'data', 'collectible-guides.ts');
const SCREENSHOTS_ROOT = path.join(ROOT, 'public', 'screenshots', 'gta3');

const WIKI_API = 'https://gta.fandom.com/api.php';
const HEADERS = { 'User-Agent': 'AtlasGG-Guide-Fetcher/0.1 (CC-BY-SA 3.0 attribution)' };

const UNRELATED_GAME_IMAGE_RE = /(?:gtasa|gtavc|gtav\b|gtav-|gtav_|gtav\.|gtaiv|gta4|gtalcs|gtacw|gtavcs|gtaa|gta2|gta1)/i;

const COLLECTIBLE_MAP_SOURCES = [
  {
    category: 'hidden_packages',
    pageTitle: 'Map:GTA III: Hidden Packages',
    guideUrl: 'https://gta.fandom.com/wiki/Hidden_Packages_in_GTA_III/locations',
  },
  {
    category: 'rampage',
    pageTitle: 'Map:GTA III: Rampages',
    guideUrl: 'https://gta.fandom.com/wiki/Rampages_in_GTA_III',
  },
  {
    category: 'unique_stunt',
    pageTitle: 'Map:GTA III: Unique Stunt Jumps',
    guideUrl: 'https://gta.fandom.com/wiki/Unique_Stunt_Jumps_in_GTA_III',
  },
];

const ITEMS_MAP_TITLE = 'Map:GTA III: Items & Weapons';

const ITEM_CATEGORY_MAP = {
  '1': { key: 'health', guideUrl: 'https://gta.fandom.com/wiki/Health' },
  '2': { key: 'bodyarmour', guideUrl: 'https://gta.fandom.com/wiki/Body_Armor' },
  '3': { key: 'adrenaline', guideUrl: 'https://gta.fandom.com/wiki/Adrenaline' },
  '4': { key: 'bribe', guideUrl: 'https://gta.fandom.com/wiki/Police_Bribe' },
  '5': { key: 'weapons:baseball_bat', guideUrl: 'https://gta.fandom.com/wiki/Baseball_Bat' },
  '6': { key: 'weapons:pistol', guideUrl: 'https://gta.fandom.com/wiki/Pistol' },
  '7': { key: 'weapons:uzi', guideUrl: 'https://gta.fandom.com/wiki/Micro_Uzi' },
  '8': { key: 'weapons:shotgun', guideUrl: 'https://gta.fandom.com/wiki/Shotgun' },
  '9': { key: 'weapons:ak47', guideUrl: 'https://gta.fandom.com/wiki/AK-47' },
  '10': { key: 'weapons:m16', guideUrl: 'https://gta.fandom.com/wiki/M16' },
  '11': { key: 'weapons:sniper_rifle', guideUrl: 'https://gta.fandom.com/wiki/Sniper_Rifle' },
  '12': { key: 'weapons:molotov', guideUrl: 'https://gta.fandom.com/wiki/Molotov_Cocktails' },
  '14': { key: 'weapons:flame_thrower', guideUrl: 'https://gta.fandom.com/wiki/Flamethrower' },
  '15': { key: 'weapons:rocket_launcher', guideUrl: 'https://gta.fandom.com/wiki/Rocket_Launcher' },
};

const CANONICAL_ITEM_FILES = {
  health: {
    fileName: 'Healthpickup-GTA3.jpg',
    guideUrl: 'https://gta.fandom.com/wiki/Health',
  },
  bodyarmour: {
    fileName: 'BodyArmor-GTAIII.png',
    guideUrl: 'https://gta.fandom.com/wiki/Body_Armor',
  },
  bribe: {
    fileName: 'Policebribe-GTA3.jpg',
    guideUrl: 'https://gta.fandom.com/wiki/Police_Bribe',
  },
  adrenaline: {
    fileName: 'Adrenalinepill-GTA3.jpg',
    guideUrl: 'https://gta.fandom.com/wiki/Adrenaline',
  },
  'weapons:baseball_bat': {
    fileName: 'BaseballBat-GTAIII.png',
    guideUrl: 'https://gta.fandom.com/wiki/Baseball_Bat',
  },
  'weapons:pistol': {
    fileName: 'Pistol-GTA3.png',
    guideUrl: 'https://gta.fandom.com/wiki/Pistol',
  },
  'weapons:ak47': {
    fileName: 'AK-47-GTA3.png',
    guideUrl: 'https://gta.fandom.com/wiki/AK-47',
  },
  'weapons:m16': {
    fileName: 'M16-GTA3.png',
    guideUrl: 'https://gta.fandom.com/wiki/M16',
  },
  'weapons:flame_thrower': {
    fileName: 'Flamethrower-GTA3.png',
    guideUrl: 'https://gta.fandom.com/wiki/Flamethrower',
  },
};

const CHALLENGE_PAGES = {
  challange_1: {
    pageTitle: 'Patriot Playground',
    hint: 'Portland · Portland View / Portland Beach · Off-Road checkpoint challenge (Patriot)',
  },
  challange_2: {
    pageTitle: 'A Ride in the Park',
    hint: 'Staunton Island · Belleville Park · Off-Road checkpoint challenge (Landstalker)',
  },
  challange_3: {
    pageTitle: 'Multistorey Mayhem',
    hint: 'Staunton Island · Newport Multistory Car Park · Off-Road checkpoint challenge (Stallion)',
  },
  challange_4: {
    pageTitle: 'Gripped!',
    hint: 'Shoreside Vale · Wichita Gardens · Off-Road checkpoint challenge (Patriot)',
  },
  challange_5: {
    pageTitle: 'Diablo Destruction',
    hint: 'Portland · Hepburn Heights · RC Toyz van challenge (destroy Diablo Stallions)',
  },
  challange_6: {
    pageTitle: 'Mafia Massacre',
    hint: 'Portland · Saint Mark\'s · RC Toyz van challenge (destroy Mafia Sentinels)',
  },
  challange_7: {
    pageTitle: 'Casino Calamity',
    hint: 'Staunton Island · Torrington · RC Toyz van challenge (destroy Yakuza Stingers)',
  },
  challange_8: {
    pageTitle: 'Rumpo Rampage',
    hint: 'Shoreside Vale · Wichita Gardens · RC Toyz van challenge (destroy Hoods Rumpo XLs)',
  },
};

const STATIC_SERVICE_GUIDES = {
  safehouse_1: {
    fileName: 'PortlandIslandsafehouse-GTA3-exterior.jpg',
    hint: 'Portland · Red Light District safehouse (garage + save point)',
    guideUrl: 'https://gta.fandom.com/wiki/Portland_Hideout',
  },
  safehouse_2: {
    fileName: 'StauntonIslandsafehouse-GTA3-exterior.jpg',
    hint: 'Staunton Island · Belleville Park safehouse (garage + save point)',
    guideUrl: 'https://gta.fandom.com/wiki/Staunton_Island_Hideout',
  },
  safehouse_3: {
    fileName: 'ShoresideValesafehouse-GTA3-exterior.jpg',
    hint: 'Shoreside Vale · Wichita Gardens safehouse (garage + save point)',
    guideUrl: 'https://gta.fandom.com/wiki/Shoreside_Vale_Hideout',
  },
  garage_1: {
    fileName: 'EmergencyVehicleCrane-GTAIII.jpg',
    hint: 'Portland Harbor · Emergency Vehicle Crane (7 emergency vehicles)',
    guideUrl: 'https://gta.fandom.com/wiki/Emergency_Vehicle_Crane',
  },
  garage_2: {
    fileName: 'ImportExport-PortlandGarage.jpg',
    hint: 'Portland Harbor · Import/Export Garage (16 vehicles)',
    guideUrl: 'https://gta.fandom.com/wiki/Import/Export_(GTA_III)',
  },
  garage_3: {
    fileName: 'ImportExport-GTAIII-ShoresideVale-garage.jpg',
    hint: 'Shoreside Vale · Pike Creek Import/Export Garage (16 vehicles)',
    guideUrl: 'https://gta.fandom.com/wiki/Import/Export_(GTA_III)',
  },
  bomb_shop_1: {
    fileName: '8-BallAutos-GTA3-Harwood.jpg',
    hint: 'Portland · Harwood · 8-Ball Autos (Ignition car bomb — $1,000)',
    guideUrl: 'https://gta.fandom.com/wiki/Eightballs_Autoyard',
  },
  bomb_shop_2: {
    fileName: '8BallsAutoyard-GTAIII-Newport.jpg',
    hint: 'Staunton Island · Newport · 8-Ball Autos (Timed car bomb — $1,000)',
    guideUrl: 'https://gta.fandom.com/wiki/Eightballs_Autoyard',
  },
  bomb_shop_3: {
    fileName: '8BallsAutoyard-GTAIII-PikeCreek.jpg',
    hint: 'Shoreside Vale · Pike Creek · 8-Ball Autos (Remote-detonated car bomb)',
    guideUrl: 'https://gta.fandom.com/wiki/Eightballs_Autoyard',
  },
  paynspray_1: {
    fileName: 'PaynSpray-GTAIII-RedLightDistrict.png',
    hint: 'Portland · Red Light District · Pay \'n\' Spray ($1,000 respray & repair)',
    guideUrl: 'https://gta.fandom.com/wiki/Pay_%27n%27_Spray',
  },
  paynspray_2: {
    fileName: 'PaynSpray-GTAIII-Newport.png',
    hint: 'Staunton Island · Newport · Pay \'n\' Spray ($1,000 respray & repair)',
    guideUrl: 'https://gta.fandom.com/wiki/Pay_%27n%27_Spray',
  },
  paynspray_3: {
    fileName: 'PaynSpray-GTAIII-PikeCreek.png',
    hint: 'Shoreside Vale · Pike Creek · Pay \'n\' Spray ($1,000 respray & repair)',
    guideUrl: 'https://gta.fandom.com/wiki/Pay_%27n%27_Spray',
  },
  ammunation_1: {
    fileName: 'Ammu-Nation-GTA3-Portland-exterior.jpg',
    hint: 'Portland · Red Light District · Ammu-Nation weapon shop',
    guideUrl: 'https://gta.fandom.com/wiki/Ammu-Nation',
  },
  ammunation_2: {
    fileName: 'Ammu-Nation-GTAIII-Staunton-exterior.jpg',
    hint: 'Staunton Island · Newport · Ammu-Nation weapon shop',
    guideUrl: 'https://gta.fandom.com/wiki/Ammu-Nation',
  },
  ammunation_3: {
    fileName: 'Ammu-Nation-GTAIII-shopping.jpg',
    hint: 'Shoreside Vale · Pike Creek · Weapon shop',
    guideUrl: 'https://gta.fandom.com/wiki/Ammu-Nation',
  },
};

const ISLAND_LABELS = {
  portland: 'Portland',
  staunton: 'Staunton Island',
  shoreside: 'Shoreside Vale',
};

const ITEM_MATCH_MAX_DIST_M = 180;

function stripFilePrefix(raw) {
  if (!raw || typeof raw !== 'string') return undefined;
  return raw.replace(/^File:/i, '').trim() || undefined;
}

function cleanWikiText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\[\[File:[^\]]+\]\]/gi, '')
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/<br\s*\/?>/gi, ' · ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s*·\s*·\s*/g, ' · ')
    .replace(/^\s*·\s*|\s*·\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function wikiFilePageUrl(fileName, fallback) {
  return fileName
    ? `https://gta.fandom.com/wiki/File:${encodeURIComponent(fileName.replace(/ /g, '_'))}`
    : fallback;
}

function markerKey(marker) {
  return marker.subcategory ? `${marker.category}:${marker.subcategory}` : marker.category;
}

function fitAxisTransform(wikiVals, worldVals) {
  const sWiki = [...wikiVals].sort((a, b) => a - b);
  const sWorld = [...worldVals].sort((a, b) => a - b);
  const n = sWiki.length;
  const meanX = sWiki.reduce((a, b) => a + b, 0) / n;
  const meanY = sWorld.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = sWiki[i] - meanX;
    num += dx * (sWorld[i] - meanY);
    den += dx * dx;
  }
  const scale = num / den;
  const offset = meanY - scale * meanX;
  return { scale, offset };
}

function matchOneToOne(wikiItems, targetMarkers, tx, ty) {
  const pairs = [];
  for (let wi = 0; wi < wikiItems.length; wi++) {
    const w = wikiItems[wi];
    const wx = tx.scale * w.x + tx.offset;
    const wy = ty.scale * w.y + ty.offset;
    for (let mi = 0; mi < targetMarkers.length; mi++) {
      const m = targetMarkers[mi];
      pairs.push({ wi, mi, dist: Math.hypot(wx - m.worldX, wy - m.worldY) });
    }
  }
  pairs.sort((a, b) => a.dist - b.dist);

  const usedW = new Set();
  const usedM = new Set();
  const matched = [];
  for (const p of pairs) {
    if (usedW.has(p.wi) || usedM.has(p.mi)) continue;
    usedW.add(p.wi);
    usedM.add(p.mi);
    matched.push({ wiki: wikiItems[p.wi], marker: targetMarkers[p.mi], dist: p.dist });
  }
  return matched;
}

function extractImageRef(raw) {
  if (!raw || typeof raw !== 'string') return undefined;
  const m = raw.match(/\[\[File:([^|\]]+)/i);
  return m ? m[1].trim() : undefined;
}

async function findLocalScreenshot(category, markerId) {
  for (const ext of ['webp', 'jpg', 'jpeg', 'png']) {
    const p = path.join(SCREENSHOTS_ROOT, category, `${markerId}.${ext}`);
    try {
      const st = await fs.stat(p);
      if (st.size > 500) {
        return `/screenshots/gta3/${category}/${markerId}.${ext}`;
      }
    } catch {
      // not present locally
    }
  }
  return undefined;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function resolveThumbUrls(fileNames) {
  const unique = Array.from(new Set(fileNames.filter(Boolean)));
  const urlMap = new Map();
  const batchSize = 40;

  for (let i = 0; i < unique.length; i += batchSize) {
    const batch = unique.slice(i, i + batchSize);
    const titlesParam = batch.map((f) => `File:${f}`).join('|');
    const url =
      `${WIKI_API}?action=query&titles=${encodeURIComponent(titlesParam)}` +
      `&prop=imageinfo&iiprop=url&iiurlwidth=640&format=json`;
    const data = await fetchJson(url);

    const normMap = new Map();
    if (data.query?.normalized) {
      for (const n of data.query.normalized) {
        normMap.set(n.to, n.from);
      }
    }

    for (const page of Object.values(data.query?.pages ?? {})) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      const thumbUrl = info.thumburl || info.url;
      if (!thumbUrl) continue;
      const cleanTitle = page.title.replace(/^File:/i, '');
      urlMap.set(cleanTitle.toLowerCase(), thumbUrl);
      urlMap.set(cleanTitle.replace(/ /g, '_').toLowerCase(), thumbUrl);
      const orig = normMap.get(page.title);
      if (orig) {
        urlMap.set(orig.replace(/^File:/i, '').toLowerCase(), thumbUrl);
      }
    }
  }
  return urlMap;
}

async function resolvePageImages(pageTitles) {
  const unique = Array.from(new Set(pageTitles.filter(Boolean)));
  const url =
    `${WIKI_API}?action=query&titles=${encodeURIComponent(unique.join('|'))}` +
    `&prop=pageimages|info&pithumbsize=640&inprop=url&redirects=1&format=json`;
  const data = await fetchJson(url);
  const byTitle = new Map();

  for (const page of Object.values(data.query?.pages ?? {})) {
    if (page.missing || !page.thumbnail?.source) continue;
    byTitle.set(page.title.toLowerCase(), {
      imageUrl: page.thumbnail.source,
      pageUrl: page.fullurl || `https://gta.fandom.com/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
      pageImage: page.pageimage,
    });
  }
  return byTitle;
}

function lookupUrl(urlMap, fileName) {
  if (!fileName) return undefined;
  return (
    urlMap.get(fileName.toLowerCase()) ||
    urlMap.get(fileName.replace(/ /g, '_').toLowerCase())
  );
}

async function fetchMapJson(pageTitle) {
  const url =
    `${WIKI_API}?action=query&titles=${encodeURIComponent(pageTitle)}` +
    `&prop=revisions&rvprop=content&rvslots=main&format=json`;
  const data = await fetchJson(url);
  const page = Object.values(data.query.pages)[0];
  if (!page || page.missing) throw new Error(`Missing wiki map page: ${pageTitle}`);
  return JSON.parse(page.revisions[0].slots.main['*']);
}

async function main() {
  const markersSource = await fs.readFile(MARKERS_PATH, 'utf-8');
  const match = markersSource.match(/= (\[[\s\S]*\]) as const;/);
  if (!match) throw new Error('Could not parse generated-markers.ts');
  const allMarkers = JSON.parse(match[1]);

  // 1. Fetch collectible maps (160 markers)
  const rawByCat = new Map();
  for (const src of COLLECTIBLE_MAP_SOURCES) {
    const mapJson = await fetchMapJson(src.pageTitle);
    rawByCat.set(
      src.category,
      mapJson.markers.map((m) => ({
        id: String(m.id),
        x: Number(m.position[0]),
        y: Number(m.position[1]),
        title: String(m.popup?.title ?? '').trim(),
        hint: cleanWikiText(m.popup?.description ?? ''),
        fileName: extractImageRef(m.popup?.description ?? '') || stripFilePrefix(m.popup?.image),
      }))
    );
  }

  const hpWiki = rawByCat.get('hidden_packages');
  const hpOurs = allMarkers.filter((m) => m.category === 'hidden_packages');
  const tx = fitAxisTransform(
    hpWiki.map((i) => i.x),
    hpOurs.map((m) => m.worldX)
  );
  const ty = fitAxisTransform(
    hpWiki.map((i) => i.y),
    hpOurs.map((m) => m.worldY)
  );

  const collectibleMatches = [];
  for (const src of COLLECTIBLE_MAP_SOURCES) {
    const matched = matchOneToOne(
      rawByCat.get(src.category),
      allMarkers.filter((m) => m.category === src.category),
      tx,
      ty
    );
    const avg = matched.reduce((a, x) => a + x.dist, 0) / matched.length;
    console.log(`Matched ${src.category}: ${matched.length} (avg dist ${avg.toFixed(1)}m)`);
    for (const item of matched) {
      collectibleMatches.push({ src, item });
    }
  }

  // 2. Fetch Map:GTA III: Items & Weapons (113 markers)
  const itemsMapJson = await fetchMapJson(ITEMS_MAP_TITLE);
  const itemsByKey = new Map();
  for (const m of itemsMapJson.markers) {
    const cfg = ITEM_CATEGORY_MAP[String(m.categoryId)];
    if (!cfg) continue;
    const list = itemsByKey.get(cfg.key) ?? [];
    list.push({
      id: String(m.id),
      key: cfg.key,
      guideUrl: cfg.guideUrl,
      x: Number(m.position[0]),
      y: Number(m.position[1]),
      title: String(m.popup?.title ?? '').trim(),
      hint: cleanWikiText(m.popup?.description ?? ''),
      fileName: stripFilePrefix(m.popup?.image) || extractImageRef(m.popup?.description ?? ''),
    });
    itemsByKey.set(cfg.key, list);
  }

  const itemCategories = ['health', 'bodyarmour', 'bribe', 'adrenaline', 'weapons'];
  const itemMarkers = allMarkers.filter((m) => itemCategories.includes(m.category));
  const itemMarkersByKey = new Map();
  for (const marker of itemMarkers) {
    const key = markerKey(marker);
    const list = itemMarkersByKey.get(key) ?? [];
    list.push(marker);
    itemMarkersByKey.set(key, list);
  }

  const matchedItemsByMarkerId = new Map();
  for (const [key, targetMarkers] of itemMarkersByKey.entries()) {
    const wikiItems = itemsByKey.get(key) ?? [];
    const matched = matchOneToOne(wikiItems, targetMarkers, tx, ty);
    const kept = matched.filter((x) => x.dist <= ITEM_MATCH_MAX_DIST_M);
    const avg = kept.length ? kept.reduce((a, x) => a + x.dist, 0) / kept.length : 0;
    console.log(
      `Matched ${key}: ${kept.length}/${targetMarkers.length} wiki exact ` +
        `(wiki pool=${wikiItems.length}, avg dist ${avg.toFixed(1)}m)`
    );
    for (const item of kept) {
      matchedItemsByMarkerId.set(item.marker.id, item);
    }
  }

  // 3. Collect all file names to resolve via imageinfo (collectibles + items + canonical + services)
  const fileNamesToResolve = [
    ...collectibleMatches.map((x) => x.item.wiki.fileName),
    ...Array.from(itemsByKey.values()).flatMap((list) => list.map((i) => i.fileName)),
    ...Object.values(CANONICAL_ITEM_FILES).map((c) => c.fileName),
    ...Object.values(STATIC_SERVICE_GUIDES).map((s) => s.fileName),
  ];

  console.log('Resolving official 640px thumbnail URLs via GTA Wiki MediaWiki API...');
  const urlMap = await resolveThumbUrls(fileNamesToResolve);
  console.log(`Resolved ${urlMap.size} thumbnail keys.`);

  // 4. Resolve 8 Challenge page images via MediaWiki pageimages
  console.log('Resolving 8 Challenge page images via MediaWiki pageimages...');
  const challengePageMap = await resolvePageImages(
    Object.values(CHALLENGE_PAGES).map((c) => c.pageTitle)
  );
  console.log(`Resolved ${challengePageMap.size}/${Object.keys(CHALLENGE_PAGES).length} challenge pageimages.`);

  // Build per-key fallback thumbnail URLs from resolved wiki map items (in case canonical is missing)
  const fallbackItemImageByKey = new Map();
  for (const [key, list] of itemsByKey.entries()) {
    for (const wikiItem of list) {
      const thumb = lookupUrl(urlMap, wikiItem.fileName);
      if (thumb) {
        fallbackItemImageByKey.set(key, {
          fileName: wikiItem.fileName,
          imageUrl: thumb,
          guideUrl: wikiItem.guideUrl,
        });
        break;
      }
    }
  }

  const entries = {};
  let localCount = 0;
  let remoteCount = 0;

  // Populate 160 collectibles
  for (const { src, item } of collectibleMatches) {
    const localImg = await findLocalScreenshot(src.category, item.marker.id);
    const fname = item.wiki.fileName;
    const remoteImg = lookupUrl(urlMap, fname);
    if (localImg) localCount++;
    else if (remoteImg) remoteCount++;
    const finalImageUrl = localImg || remoteImg;

    entries[item.marker.id] = {
      hint: item.wiki.hint || `${ISLAND_LABELS[item.marker.island] ?? item.marker.island} · ${item.marker.title.en}`,
      wikiUrl: wikiFilePageUrl(fname, src.guideUrl),
      guideUrl: src.guideUrl,
      ...(finalImageUrl ? { imageUrl: finalImageUrl } : {}),
    };
  }

  // Populate 125 items & weapons (exact match -> canonical GTA III icon -> same-subcategory wiki fallback)
  for (const marker of itemMarkers) {
    const key = markerKey(marker);
    const islandLabel = ISLAND_LABELS[marker.island] ?? marker.island;
    const matched = matchedItemsByMarkerId.get(marker.id);
    const canonical = CANONICAL_ITEM_FILES[key];
    const subFallback = fallbackItemImageByKey.get(key);

    let fileName;
    let remoteImg;
    let guideUrl;
    let hint;

    if (matched) {
      const matchedThumb = lookupUrl(urlMap, matched.wiki.fileName);
      if (matchedThumb) {
        fileName = matched.wiki.fileName;
        remoteImg = matchedThumb;
        guideUrl = matched.wiki.guideUrl;
        hint = matched.wiki.hint
          ? `${islandLabel} · ${matched.wiki.hint}`
          : `${islandLabel} · ${marker.title.en}`;
      }
    }

    if (!remoteImg && canonical) {
      const canonicalThumb = lookupUrl(urlMap, canonical.fileName);
      if (canonicalThumb) {
        fileName = canonical.fileName;
        remoteImg = canonicalThumb;
        guideUrl = canonical.guideUrl;
        hint = `${islandLabel} · ${marker.title.en} pickup`;
      }
    }

    if (!remoteImg && subFallback) {
      fileName = subFallback.fileName;
      remoteImg = subFallback.imageUrl;
      guideUrl = subFallback.guideUrl;
      hint = `${islandLabel} · ${marker.title.en} pickup`;
    }

    const localImg = await findLocalScreenshot(marker.category, marker.id);
    if (localImg) localCount++;
    else if (remoteImg) remoteCount++;
    const finalImageUrl = localImg || remoteImg;

    entries[marker.id] = {
      hint: hint || `${islandLabel} · ${marker.title.en}`,
      wikiUrl: wikiFilePageUrl(fileName, guideUrl || 'https://gta.fandom.com/wiki/Weapons_in_GTA_III'),
      guideUrl: guideUrl || 'https://gta.fandom.com/wiki/Weapons_in_GTA_III',
      ...(finalImageUrl ? { imageUrl: finalImageUrl } : {}),
    };
  }

  // Populate 8 challenges
  for (const marker of allMarkers.filter((m) => m.category === 'challenges')) {
    const cfg = CHALLENGE_PAGES[marker.id];
    if (!cfg) continue;
    const resolved = challengePageMap.get(cfg.pageTitle.toLowerCase());
    const localImg = await findLocalScreenshot('challenges', marker.id);
    const remoteImg = resolved?.imageUrl;
    if (localImg) localCount++;
    else if (remoteImg) remoteCount++;
    const finalImageUrl = localImg || remoteImg;
    const pageUrl =
      resolved?.pageUrl ||
      `https://gta.fandom.com/wiki/${encodeURIComponent(cfg.pageTitle.replace(/ /g, '_'))}`;

    entries[marker.id] = {
      hint: cfg.hint,
      wikiUrl: pageUrl,
      guideUrl: pageUrl,
      ...(finalImageUrl ? { imageUrl: finalImageUrl } : {}),
    };
  }

  // Populate 15 static GTA III service markers (safehouses, garages, bomb shops, pay 'n' sprays, ammunations)
  for (const [markerId, cfg] of Object.entries(STATIC_SERVICE_GUIDES)) {
    const marker = allMarkers.find((m) => m.id === markerId);
    if (!marker) continue;
    const localImg = await findLocalScreenshot(marker.category, markerId);
    const remoteImg = lookupUrl(urlMap, cfg.fileName);
    if (localImg) localCount++;
    else if (remoteImg) remoteCount++;
    const finalImageUrl = localImg || remoteImg;

    entries[markerId] = {
      hint: cfg.hint,
      wikiUrl: wikiFilePageUrl(cfg.fileName, cfg.guideUrl),
      guideUrl: cfg.guideUrl,
      ...(finalImageUrl ? { imageUrl: finalImageUrl } : {}),
    };
  }

  // Sanity audit across all 308 markers
  const countsByCat = {};
  const missingImages = [];
  const badImages = [];
  for (const marker of allMarkers) {
    const entry = entries[marker.id];
    countsByCat[marker.category] = countsByCat[marker.category] ?? { total: 0, withImage: 0 };
    countsByCat[marker.category].total++;
    if (entry?.imageUrl) {
      countsByCat[marker.category].withImage++;
      if (UNRELATED_GAME_IMAGE_RE.test(entry.imageUrl)) {
        badImages.push({ id: marker.id, imageUrl: entry.imageUrl });
      }
    } else {
      missingImages.push(marker.id);
    }
  }

  console.log('\nCoverage per category:');
  for (const [cat, stat] of Object.entries(countsByCat)) {
    console.log(`  ${cat}: ${stat.withImage}/${stat.total}`);
  }

  if (badImages.length > 0) {
    throw new Error(`Detected unrelated non-GTA-III image URLs: ${JSON.stringify(badImages)}`);
  }
  if (missingImages.length > 0) {
    throw new Error(`Missing imageUrl for ${missingImages.length} markers: ${missingImages.join(', ')}`);
  }

  const tsOut = `// AUTO-GENERATED by scripts/fetch-gta3-wiki-hints.mjs
// Source: GTA Wiki (https://gta.fandom.com) — CC-BY-SA 3.0
export interface CollectibleGuideEntry {
  readonly hint: string;
  readonly wikiUrl: string;
  readonly guideUrl: string;
  readonly imageUrl?: string;
}

export const GTA3_COLLECTIBLE_GUIDES: Readonly<Record<string, CollectibleGuideEntry>> = ${JSON.stringify(entries, null, 2)} as const;
`;
  await fs.writeFile(OUT_TS_PATH, tsOut, 'utf-8');
  console.log(
    `\nWrote ${Object.keys(entries).length}/${allMarkers.length} guide entries ` +
      `(local: ${localCount}, wiki thumburl: ${remoteCount}) -> ${path.relative(ROOT, OUT_TS_PATH)}`
  );
}

main().catch((err) => {
  console.error('Guide fetch failed:', err);
  process.exit(1);
});
