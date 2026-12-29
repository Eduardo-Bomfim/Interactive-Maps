/**
 * Fetches CC-BY-SA 3.0 collectible location hints & reference links from the
 * public GTA Wiki MediaWiki API (`gta.fandom.com/api.php`) for all 160 GTA III
 * collectibles (100 Hidden Packages, 40 Rampage triggers, 20 Unique Stunt Jumps).
 *
 * Note: Automated downloading of image binaries from `static.wikia.nocookie.net`
 * is gated by Cloudflare HTTP 403, so this script stores only open API metadata
 * (district/direction/target hints + official GTA Wiki guide URLs) and supports
 * optional local self-hosted screenshots placed in `public/screenshots/gta3/`.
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

const MAP_SOURCES = [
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

function cleanWikiText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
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
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) throw new Error(`HTTP ${res.status} resolving imageinfo batch`);
    const data = await res.json();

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

async function main() {
  const markersSource = await fs.readFile(MARKERS_PATH, 'utf-8');
  const match = markersSource.match(/= (\[[\s\S]*\]) as const;/);
  if (!match) throw new Error('Could not parse generated-markers.ts');
  const allMarkers = JSON.parse(match[1]);

  const rawByCat = new Map();
  for (const src of MAP_SOURCES) {
    const url =
      `${WIKI_API}?action=query&titles=${encodeURIComponent(src.pageTitle)}` +
      `&prop=revisions&rvprop=content&rvslots=main&format=json`;
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${src.pageTitle}`);
    const data = await res.json();
    const page = Object.values(data.query.pages)[0];
    const mapJson = JSON.parse(page.revisions[0].slots.main['*']);
    rawByCat.set(
      src.category,
      mapJson.markers.map((m) => ({
        id: String(m.id),
        x: Number(m.position[0]),
        y: Number(m.position[1]),
        title: String(m.popup?.title ?? '').trim(),
        hint: cleanWikiText(m.popup?.description ?? ''),
        fileName: extractImageRef(m.popup?.description ?? ''),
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

  const allMatches = [];
  for (const src of MAP_SOURCES) {
    const matched = matchOneToOne(
      rawByCat.get(src.category),
      allMarkers.filter((m) => m.category === src.category),
      tx,
      ty
    );
    const avg = matched.reduce((a, x) => a + x.dist, 0) / matched.length;
    console.log(`Matched ${src.category}: ${matched.length} (avg dist ${avg.toFixed(1)}m)`);
    for (const item of matched) {
      allMatches.push({ src, item });
    }
  }

  console.log('Resolving official 640px thumbnail URLs via GTA Wiki MediaWiki API...');
  const urlMap = await resolveThumbUrls(allMatches.map((x) => x.item.wiki.fileName));
  console.log(`Resolved ${urlMap.size} thumbnail keys.`);

  const entries = {};
  let localCount = 0;
  let remoteCount = 0;

  for (const { src, item } of allMatches) {
    const localImg = await findLocalScreenshot(src.category, item.marker.id);
    const fname = item.wiki.fileName;
    const remoteImg = fname
      ? urlMap.get(fname.toLowerCase()) || urlMap.get(fname.replace(/ /g, '_').toLowerCase())
      : undefined;

    if (localImg) localCount++;
    else if (remoteImg) remoteCount++;

    const finalImageUrl = localImg || remoteImg;
    const wikiFilePage = fname
      ? `https://gta.fandom.com/wiki/File:${encodeURIComponent(fname.replace(/ /g, '_'))}`
      : src.guideUrl;

    entries[item.marker.id] = {
      hint: item.wiki.hint,
      wikiUrl: wikiFilePage,
      guideUrl: src.guideUrl,
      ...(finalImageUrl ? { imageUrl: finalImageUrl } : {}),
    };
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
    `Wrote ${Object.keys(entries).length} guide entries ` +
      `(local: ${localCount}, wiki thumburl: ${remoteCount}) -> ${path.relative(ROOT, OUT_TS_PATH)}`
  );
}

main().catch((err) => {
  console.error('Guide fetch failed:', err);
  process.exit(1);
});
