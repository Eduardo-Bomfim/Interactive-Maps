import { BinaryReader } from '@/core/save-parser/binary-reader';
import {
  RENDERWARE_SCRIPT_MAGIC,
  isGvasBuffer,
  unwrapGvasPayload,
} from '@/core/save-parser/gvas-unwrapper';
import {
  type IslandProgressBreakdown,
  type ParsedSaveResult,
  type SaveFormatKind,
  type SaveParserAdapter,
  SaveParserError,
} from '@/core/save-parser/types';
import type { IslandId, MarkerDefinition } from '@/core/types/game';
import { gta3LevelToIsland, gta3WorldToMap } from '../coordinates';
import { GTA3_GARAGES, GTA3_TOTAL_GARAGE_VEHICLES } from '../data/garages';
import { GTA3_MARKERS } from '../data/generated-markers';

/** Unique stunt jump ID ordering inside GTA III script variable space. */
export const GTA3_JUMP_IDS: readonly number[] = [
  11, 1, 10, 2, 5, 6, 7, 3, 13, 4, 14, 12, 20, 19, 18, 17, 16, 9, 8, 15,
] as const;

/** Block 17 Stats payload offsets (after 4-byte payload size header) for the 8 challenges. */
export const GTA3_CHALLENGE_OFFSETS: readonly number[] = [
  228, // challange_1: Patriot Playground
  352, // challange_2: A Ride in the Park
  348, // challange_3: Multistorey Mayhem
  356, // challange_4: Gripped!
  240, // challange_5: Diablo Destruction
  232, // challange_6: Mafia Massacre
  236, // challange_7: Casino Calamity
  360, // challange_8: Rumpo Rampage
] as const;

/** Map-space tolerance for matching saved pickup coordinates to marker coordinates. */
const PICKUP_MATCH_TOLERANCE = 0.45;

/** Maximum pickup slots in GTA III CPickups::aPickUps. */
const MAX_PICKUP_SLOTS = 336;

/** Byte size of one serialized CPickup entry. */
const PICKUP_STRUCT_SIZE = 0x1c;

/** Pickup model IDs in GTA III. */
const MODEL_HIDDEN_PACKAGE = 1321;
const MODEL_RAMPAGE = 1392;

/** Pickup types in GTA III. */
const PICKUP_TYPE_NONE = 0;
const PICKUP_TYPE_ONCE = 3;
const PICKUP_TYPE_COLLECTABLE1 = 5;

/** Magic header used by GTA III: The Definitive Edition PC saves (`00 ff 00 ff` LE). */
export const GSG_DE_MAGIC = 0xff00ff00;

/** Block 16 Stats payload offsets (GSG DE format, no inner 4-byte size header) for the 8 challenges. */
export const GTA3_DE_CHALLENGE_OFFSETS: readonly number[] = [
  224, // challange_1: Patriot Playground
  348, // challange_2: A Ride in the Park
  344, // challange_3: Multistorey Mayhem
  352, // challange_4: Gripped!
  236, // challange_5: Diablo Destruction
  228, // challange_6: Mafia Massacre
  232, // challange_7: Casino Calamity
  356, // challange_8: Rumpo Rampage
] as const;

/** Friendly mission names for internal GXT mission codes saved by GTA III DE. */
const GTA3_MISSION_LABELS: Readonly<Record<string, string>> = {
  EBALL1: "Give Me Liberty",
  LUIGI1: "Luigi's Girls",
  LUIGI2: "Don't Spank Ma Bitch Up",
  LUIGI3: 'Drive Misty for Me',
  LUIGI4: 'Pump-Action Pimp',
  LUIGI5: 'The Fuzz Ball',
  JOEY1: "Mike Lips' Last Lunch",
  JOEY2: 'Farewell "Chunky" Lee Chong',
  JOEY3: 'Van Heist',
  JOEY4: "Cipriani's Chauffeur",
  JOEY5: 'Dead Skunk in the Trunk',
  JOEY6: 'The Getaway',
  TONI1: 'Taking Out the Laundry',
  TONI2: 'The Pick-Up',
  TONI3: "Salvatore's Called a Meeting",
  TONI4: 'Triads and Tribulations',
  TONI5: 'Blow Fish',
  FRANK1: 'Chaperone',
  FRANK2: 'Cutting the Grass',
  'FRANK2.1': 'Bomb Da Base: Act I',
  FRANK3: 'Bomb Da Base: Act II',
  FRANK4: 'Last Requests',
  DIABLO1: 'Turismo',
  DIABLO2: 'I Scream, You Scream',
  DIABLO3: 'Trial by Fire',
  DIABLO4: 'Big\'n\'Veiny',
  MEAT1: 'The Crook',
  MEAT2: 'The Thieves',
  MEAT3: 'The Wife',
  MEAT4: 'Her Lover',
  AS1: 'Sayonara Salvatore',
  AS2: 'Under Surveillance',
  AS3: 'Paparazzi Purge',
  AS4: "Payday for Ray",
  AS5: 'Two-Faced Tanner',
  KENJI1: 'Kanbu Bust-out',
  KENJI2: 'Grand Theft Auto',
  KENJI3: 'Deal Steal',
  KENJI4: 'Shima',
  KENJI5: 'Smack Down',
  RAY1: 'Silence the Sneak',
  RAY2: 'Arms Shortage',
  RAY3: 'Evidence Dash',
  RAY4: 'Gone Fishing',
  RAY5: 'Plaster Blaster',
  RAY6: 'Marked Man',
  LOVE1: 'Liberator',
  LOVE2: 'Waka-Gashira Wipeout!',
  LOVE3: 'A Drop in the Ocean',
  LOVE4: 'Grand Theft Aero',
  LOVE5: 'Escort Service',
  LOVE6: 'Decoy',
  LOVE7: "Love's Disappearance",
  YARD1: 'Bling-Bling Scramble',
  YARD2: 'Uzi Rider',
  YARD3: 'Gangcar Round-Up',
  YARD4: 'Kingdom Come',
  ASUSB1: 'Bait',
  ASUSB2: 'Espresso-2-Go!',
  ASUSB3: 'S.A.M.',
  CAT1: 'The Exchange',
  HOOD1: 'Uzi Money',
  HOOD2: 'Toyminator',
  HOOD3: 'Rigged to Blow',
  HOOD4: 'Bullion Run',
  HOOD5: 'Rumble',
  RC1: 'Diablo Destruction',
  RC2: 'Mafia Massacre',
  RC3: 'Casino Calamity',
  RC4: 'Rumpo Rampage',
  FM1: 'Patriot Playground',
  FM2: 'A Ride in the Park',
  FM3: 'Gripped!',
  FM4: 'Multistorey Mayhem',
};

/** Script variable offsets in GTA III DE (`//Globalvariables V2`). */
const DE_USJ_FLAGS_OFFSET = 3192;
const DE_RAMPAGE_FLAGS_OFFSET = 3512;

/** Script variable layout sizes mapped to jump flag table offset inside ScriptSpace. */
const SCRIPT_JUMP_FLAG_OFFSETS: Readonly<Record<number, number>> = {
  0x4364: 0xc3c,
  0x4a08: 0x7c4,
};

interface SaveBlock {
  index: number;
  size: number;
  data: ArrayBuffer;
}

interface RampagePairGroup {
  pairId: string;
  markers: MarkerDefinition[];
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function countSetBits(value: number, width: number): number {
  let count = 0;
  for (let bit = 0; bit < width; bit++) {
    if ((value & (1 << bit)) !== 0) {
      count += 1;
    }
  }
  return count;
}

function formatClock(hours: number, minutes: number): string {
  const safeHours = ((hours % 24) + 24) % 24;
  const safeMinutes = ((minutes % 60) + 60) % 60;
  return `${String(safeHours).padStart(2, '0')}:${String(safeMinutes).padStart(2, '0')}`;
}

function parseSequentialBlocks(payload: ArrayBuffer): SaveBlock[] {
  const reader = new BinaryReader(payload);
  const blocks: SaveBlock[] = [];
  let index = 0;

  while (reader.remaining >= 4) {
    const size = reader.readUint32();
    if (size === 0) {
      // Allow trailing zero padding after block chain completes.
      break;
    }
    if (size > reader.remaining) {
      throw new SaveParserError(
        'CORRUPTED_BLOCK',
        `Block ${index} declares size ${size}, exceeding remaining ${reader.remaining} bytes.`
      );
    }
    const start = reader.position;
    const data = payload.slice(start, start + size);
    reader.skip(size);
    blocks.push({ index, size, data });
    index += 1;
  }

  if (blocks.length === 0) {
    throw new SaveParserError('INVALID_FORMAT', 'No valid RenderWare save blocks found.');
  }

  return blocks;
}

function normalizeIsland(island: string): IslandId {
  if (island === 'staunton' || island === 'shoreside') {
    return island;
  }
  return 'portland';
}

function findNearestMarker(
  lat: number,
  lng: number,
  candidates: readonly MarkerDefinition[]
): MarkerDefinition | null {
  let best: MarkerDefinition | null = null;
  let bestDistSq = PICKUP_MATCH_TOLERANCE * PICKUP_MATCH_TOLERANCE;

  for (const marker of candidates) {
    const dLat = marker.lat - lat;
    const dLng = marker.lng - lng;
    const distSq = dLat * dLat + dLng * dLng;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      best = marker;
    }
  }

  return best;
}

function buildRampagePairGroups(rampageMarkers: readonly MarkerDefinition[]): RampagePairGroup[] {
  const byPair = new Map<string, MarkerDefinition[]>();
  for (const marker of rampageMarkers) {
    const pairId = marker.pairId ?? marker.id.replace(/_f$/, '');
    const list = byPair.get(pairId);
    if (list) {
      list.push(marker);
    } else {
      byPair.set(pairId, [marker]);
    }
  }

  return Array.from(byPair.entries()).map(([pairId, markers]) => ({ pairId, markers }));
}

function createEmptyIslandBreakdown(): Record<IslandId, IslandProgressBreakdown> {
  return {
    portland: {
      packagesFound: 0,
      packagesTotal: 0,
      rampagesFound: 0,
      rampagesTotal: 0,
      stuntsFound: 0,
      stuntsTotal: 0,
    },
    staunton: {
      packagesFound: 0,
      packagesTotal: 0,
      rampagesFound: 0,
      rampagesTotal: 0,
      stuntsFound: 0,
      stuntsTotal: 0,
    },
    shoreside: {
      packagesFound: 0,
      packagesTotal: 0,
      rampagesFound: 0,
      rampagesTotal: 0,
      stuntsFound: 0,
      stuntsTotal: 0,
    },
  };
}

function readSafeInt32(view: DataView, offset: number): number | null {
  if (offset < 0 || offset + 4 > view.byteLength) return null;
  return view.getInt32(offset, true);
}

function readSafeUint32(view: DataView, offset: number): number | null {
  if (offset < 0 || offset + 4 > view.byteLength) return null;
  return view.getUint32(offset, true);
}

function formatMissionName(raw: string): string {
  const cleaned = raw.replace(/\0/g, '').trim();
  if (!cleaned) return '';
  const friendly = GTA3_MISSION_LABELS[cleaned.toUpperCase()];
  return friendly ? `${friendly} (${cleaned})` : cleaned;
}

export function isGsgDefinitiveBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 0x40) return false;
  const view = new DataView(buffer);
  return view.getUint32(0, true) === GSG_DE_MAGIC;
}

function findScriptMagicOffset(view: DataView): number {
  for (let i = 0; i + 12 <= view.byteLength; i++) {
    if (view.getUint32(i, true) === RENDERWARE_SCRIPT_MAGIC) {
      return i;
    }
  }
  return -1;
}

function findDeScriptSpaceStart(view: DataView, scrOff: number): number {
  // First 3 floats in GTA III main.scm are 1/16 (0.0625), 1/32 (0.03125), 1/64 (0.015625).
  const limit = Math.min(view.byteLength - 12, scrOff + 64);
  for (let pos = scrOff + 8; pos <= limit; pos++) {
    const f0 = view.getFloat32(pos, true);
    const f1 = view.getFloat32(pos + 4, true);
    if (Math.abs(f0 - 0.0625) < 0.0001 && Math.abs(f1 - 0.03125) < 0.0001) {
      return pos;
    }
  }
  return scrOff + 20;
}

function computeIslandBreakdown(
  hiddenPackageMarkers: readonly MarkerDefinition[],
  rampagePairs: readonly RampagePairGroup[],
  stuntMarkers: readonly MarkerDefinition[],
  collectedIds: ReadonlySet<string>
): Record<IslandId, IslandProgressBreakdown> {
  const byIsland = createEmptyIslandBreakdown();

  for (const marker of hiddenPackageMarkers) {
    const island = normalizeIsland(marker.island);
    byIsland[island].packagesTotal += 1;
    if (collectedIds.has(marker.id)) {
      byIsland[island].packagesFound += 1;
    }
  }

  for (const pair of rampagePairs) {
    const primary = pair.markers.find((m) => !m.isAltSpawn) ?? pair.markers[0];
    if (!primary) continue;
    const island = normalizeIsland(primary.island);
    byIsland[island].rampagesTotal += 1;
    if (collectedIds.has(primary.id)) {
      byIsland[island].rampagesFound += 1;
    }
  }

  for (const marker of stuntMarkers) {
    const island = normalizeIsland(marker.island);
    byIsland[island].stuntsTotal += 1;
    if (collectedIds.has(marker.id)) {
      byIsland[island].stuntsFound += 1;
    }
  }

  return byIsland;
}

function parseGsgDefinitiveSave(
  buffer: ArrayBuffer,
  fileName: string,
  startTime: number
): ParsedSaveResult {
  const warnings: string[] = [];
  const view = new DataView(buffer);

  // Header SimpleVars: 0x24 = u32 missionLen, 0x28 = ASCII mission code
  const rawMissionLen = readSafeUint32(view, 0x24) ?? 0;
  const missionLen = rawMissionLen <= 64 && 0x28 + rawMissionLen <= buffer.byteLength ? rawMissionLen : 0;
  let rawMission = '';
  for (let i = 0; i < missionLen; i++) {
    const byte = view.getUint8(0x28 + i);
    if (byte === 0) break;
    rawMission += String.fromCharCode(byte);
  }
  const lastMissionPassed = formatMissionName(rawMission);

  const afterMission = 0x28 + missionLen;
  const currentLevel = readSafeUint32(view, afterMission + 4) ?? 1;
  const currentIsland = gta3LevelToIsland(currentLevel);
  const clockHours = afterMission + 28 < buffer.byteLength ? view.getUint8(afterMission + 28) : 0;
  const clockMinutes = afterMission + 29 < buffer.byteLength ? view.getUint8(afterMission + 29) : 0;
  const gameClock = formatClock(clockHours, clockMinutes);

  // Locate SCR\0 block
  const scrOff = findScriptMagicOffset(view);
  if (scrOff < 0) {
    throw new SaveParserError(
      'INVALID_FORMAT',
      'Definitive Edition save does not contain a valid SCR\\0 script block.'
    );
  }

  const scrBlockSize = readSafeUint32(view, scrOff + 4) ?? 0;
  const blocksStart = scrOff + 8 + scrBlockSize;
  if (scrBlockSize <= 0 || blocksStart >= buffer.byteLength) {
    throw new SaveParserError(
      'CORRUPTED_BLOCK',
      'SCR\\0 block size exceeds Definitive Edition save buffer.'
    );
  }

  const scriptSpace = findDeScriptSpaceStart(view, scrOff);
  const collectedIds = new Set<string>();

  // Unique stunt jump flags in SCR scriptSpace (+3192)
  let uniqueJumpsFromScript = 0;
  const usjTableOffset = scriptSpace + DE_USJ_FLAGS_OFFSET;
  if (usjTableOffset + GTA3_JUMP_IDS.length * 4 <= blocksStart) {
    for (let index = 0; index < GTA3_JUMP_IDS.length; index++) {
      const scriptId = GTA3_JUMP_IDS[index];
      if (scriptId === undefined) continue;
      const flag = view.getInt32(usjTableOffset + (scriptId - 1) * 4, true);
      if (flag === 1) {
        collectedIds.add(`unique_stunt_${index + 1}`);
        uniqueJumpsFromScript += 1;
      }
    }
  } else {
    warnings.push('Definitive Edition USJ flag table out of bounds.');
  }

  // Parse sequential [u32 size][payload] blocks after SCR
  const blocks: SaveBlock[] = [];
  let cursor = blocksStart;
  let blockIdx = 0;
  while (cursor + 4 <= buffer.byteLength) {
    const size = view.getUint32(cursor, true);
    if (size === 0 || size === 0xffffffff || cursor + 4 + size > buffer.byteLength) {
      break;
    }
    const start = cursor + 4;
    blocks.push({ index: blockIdx, size, data: buffer.slice(start, start + size) });
    cursor = start + size;
    blockIdx += 1;
  }

  // Garages (Block 1) & Cranes (Block 5)
  let garage1 = 0;
  let garage2 = 0;
  let garage3 = 0;

  const blockCranes = blocks[5];
  if (blockCranes && blockCranes.size >= 8) {
    const cranesView = new DataView(blockCranes.data);
    garage1 = cranesView.getUint32(4, true) & 0x7f;
  } else {
    warnings.push('Block 5 (Cranes) missing or truncated; garage_1 set to 0.');
  }

  const blockGarages = blocks[1];
  if (blockGarages && blockGarages.size >= 32) {
    const garagesView = new DataView(blockGarages.data);
    garage2 = garagesView.getUint32(24, true) & 0xffff;
    garage3 = garagesView.getUint32(28, true) & 0xffff;
  } else {
    warnings.push('Block 1 (Garages) missing or truncated; garage_2/garage_3 set to 0.');
  }

  const garageBitmasks: Record<string, number> = {
    garage_1: garage1,
    garage_2: garage2,
    garage_3: garage3,
  };

  let garageVehiclesDelivered = 0;
  for (const garage of GTA3_GARAGES) {
    const mask = garageBitmasks[garage.id] ?? 0;
    garageVehiclesDelivered += countSetBits(mask, garage.bitmaskWidth);
  }

  const hiddenPackageMarkers = GTA3_MARKERS.filter((m) => m.category === 'hidden_packages');
  const rampageMarkers = GTA3_MARKERS.filter((m) => m.category === 'rampage');
  const stuntMarkers = GTA3_MARKERS.filter((m) => m.category === 'unique_stunt');
  const challengeMarkers = GTA3_MARKERS.filter((m) => m.category === 'challenges');
  const rampagePairs = buildRampagePairGroups(rampageMarkers);

  // Pickups (Block 6 — active vs absent rule!)
  const activeHiddenPackageIds = new Set<string>();
  const activeRampagePairIds = new Set<string>();
  let hiddenPackagesFound = 0;

  const blockPickups = blocks[6];
  if (blockPickups && blockPickups.size >= MAX_PICKUP_SLOTS * PICKUP_STRUCT_SIZE) {
    const pView = new DataView(blockPickups.data);
    for (let i = 0; i < MAX_PICKUP_SLOTS; i++) {
      const base = i * PICKUP_STRUCT_SIZE;
      const type = pView.getUint8(base);
      const collected = pView.getUint8(base + 1) !== 0;
      const modelId = pView.getInt16(base + 12, true);
      const x = pView.getFloat32(base + 16, true);
      const y = pView.getFloat32(base + 20, true);

      if (type === PICKUP_TYPE_COLLECTABLE1 && !collected) {
        const mapped = gta3WorldToMap(x, y);
        const matched = findNearestMarker(mapped.lat, mapped.lng, hiddenPackageMarkers);
        if (matched) {
          activeHiddenPackageIds.add(matched.id);
        }
        continue;
      }

      if (modelId === MODEL_RAMPAGE && type === PICKUP_TYPE_ONCE && !collected) {
        const mapped = gta3WorldToMap(x, y);
        const matched = findNearestMarker(mapped.lat, mapped.lng, rampageMarkers);
        if (matched) {
          const pairId = matched.pairId ?? matched.id.replace(/_f$/, '');
          activeRampagePairIds.add(pairId);
        }
      }
    }

    for (const hp of hiddenPackageMarkers) {
      if (!activeHiddenPackageIds.has(hp.id)) {
        collectedIds.add(hp.id);
        hiddenPackagesFound += 1;
      }
    }

    for (const pair of rampagePairs) {
      if (!activeRampagePairIds.has(pair.pairId)) {
        for (const marker of pair.markers) {
          collectedIds.add(marker.id);
        }
      }
    }
  } else {
    warnings.push('Block 6 (Pickups) missing or truncated; using script rampage flags only.');
    const rampFlagOffset = scriptSpace + DE_RAMPAGE_FLAGS_OFFSET;
    if (rampFlagOffset + rampagePairs.length * 4 <= blocksStart) {
      rampagePairs.forEach((pair, idx) => {
        if (view.getInt32(rampFlagOffset + idx * 4, true) === 1) {
          for (const marker of pair.markers) {
            collectedIds.add(marker.id);
          }
        }
      });
    }
  }

  // PlayerInfo (Block 15) — cash
  let money = 0;
  const blockPlayerInfo = blocks[15];
  if (blockPlayerInfo && blockPlayerInfo.size >= 4) {
    const rawMoney = new DataView(blockPlayerInfo.data).getInt32(0, true);
    if (rawMoney >= 0) {
      money = rawMoney;
    }
  }

  // Stats (Block 16)
  let peopleKilled = 0;
  let progressMade = 0;
  let totalProgress = 154;
  let daysPassed = 0;
  let uniqueJumpsFound = uniqueJumpsFromScript;
  let totalUniqueJumps = stuntMarkers.length;
  let missionsPassed = 0;
  let totalMissions = 73;
  let rampagesPassed = rampagePairs.length - activeRampagePairIds.size;
  let totalRampages = rampagePairs.length;
  let challengesPassed = 0;

  const blockStats = blocks[16];
  if (blockStats && blockStats.size >= 360) {
    const sView = new DataView(blockStats.data);
    peopleKilled = Math.max(0, readSafeInt32(sView, 0) ?? 0);
    progressMade = Math.max(0, readSafeInt32(sView, 112) ?? 0);
    const rawTotalProgress = readSafeInt32(sView, 116) ?? 0;
    totalProgress = rawTotalProgress > 0 ? rawTotalProgress : 154;
    daysPassed = Math.max(0, readSafeInt32(sView, 148) ?? 0);

    const rawUniqueFound = readSafeInt32(sView, 176);
    if (rawUniqueFound !== null && rawUniqueFound >= 0) uniqueJumpsFound = rawUniqueFound;
    const rawTotalUnique = readSafeInt32(sView, 180);
    if (rawTotalUnique !== null && rawTotalUnique > 0) totalUniqueJumps = rawTotalUnique;

    missionsPassed = Math.max(0, readSafeInt32(sView, 188) ?? 0);
    const rawRampagesPassed = readSafeInt32(sView, 264);
    if (rawRampagesPassed !== null && rawRampagesPassed >= 0) rampagesPassed = rawRampagesPassed;
    const rawTotalRampages = readSafeInt32(sView, 268);
    if (rawTotalRampages !== null && rawTotalRampages > 0) totalRampages = rawTotalRampages;
    const rawTotalMissions = readSafeInt32(sView, 272);
    if (rawTotalMissions !== null && rawTotalMissions > 0) totalMissions = rawTotalMissions;

    for (let i = 0; i < GTA3_DE_CHALLENGE_OFFSETS.length; i++) {
      const offset = GTA3_DE_CHALLENGE_OFFSETS[i];
      if (offset === undefined) continue;
      const val = readSafeInt32(sView, offset);
      if (val !== null && val > 0) {
        collectedIds.add(`challange_${i + 1}`);
        challengesPassed += 1;
      }
    }
  } else {
    warnings.push('Block 16 (Stats) missing or truncated; summary stats defaulted.');
  }

  const byIsland = computeIslandBreakdown(
    hiddenPackageMarkers,
    rampagePairs,
    stuntMarkers,
    collectedIds
  );

  const clampedProgress =
    totalProgress > 0
      ? Math.min(100, Math.max(0, Math.round((progressMade / totalProgress) * 10000) / 100))
      : 0;

  const parseTimeMs = Math.round((nowMs() - startTime) * 100) / 100;

  return {
    collectedMarkerIds: Array.from(collectedIds),
    garageBitmasks,
    telemetry: {
      format: 'definitive-edition-gsg',
      fileName,
      fileSizeBytes: buffer.byteLength,
      parseTimeMs,
      lastMissionPassed,
      currentIsland,
      gameClock,
      money,
      progressMade,
      totalProgress,
      progressPercent: clampedProgress,
      missionsPassed,
      totalMissions,
      uniqueJumpsFound,
      totalUniqueJumps,
      rampagesPassed,
      totalRampages,
      hiddenPackagesFound,
      totalHiddenPackages: hiddenPackageMarkers.length,
      challengesPassed,
      totalChallenges: challengeMarkers.length,
      garageVehiclesDelivered,
      totalGarageVehicles: GTA3_TOTAL_GARAGE_VEHICLES,
      peopleKilled,
      daysPassed,
      byIsland,
    },
    warnings,
    parsedAtIso: new Date().toISOString(),
  };
}

export function parseGta3Save(buffer: ArrayBuffer, fileName = 'GTA3SF1.sav'): ParsedSaveResult {
  const startTime = nowMs();

  if (buffer.byteLength === 0) {
    throw new SaveParserError('EMPTY_FILE', 'The selected save file is empty.');
  }

  // Real GTA III: The Definitive Edition PC save format (Grove Street Games 0xFF00FF00)
  if (isGsgDefinitiveBuffer(buffer)) {
    return parseGsgDefinitiveSave(buffer, fileName, startTime);
  }

  const warnings: string[] = [];
  let format: SaveFormatKind;
  let rwPayload: ArrayBuffer;

  if (isGvasBuffer(buffer)) {
    format = 'definitive-edition-gvas';
    const unwrapped = unwrapGvasPayload(buffer);
    rwPayload = unwrapped.payload;
  } else {
    format = 'classic-renderware';
    rwPayload = buffer;
  }

  const blocks = parseSequentialBlocks(rwPayload);
  const block0 = blocks[0];
  if (!block0 || block0.size < 0xcc) {
    throw new SaveParserError(
      'INVALID_FORMAT',
      'Block 0 (SimpleVariables + ScriptData) is missing or too small.'
    );
  }

  const b0Reader = new BinaryReader(block0.data);
  const b0View = new DataView(block0.data);

  // Verify script magic 'SCR\0' at offset 0xC0 inside Block 0 data.
  if (b0View.getUint32(0xc0, true) !== RENDERWARE_SCRIPT_MAGIC) {
    throw new SaveParserError(
      'INVALID_FORMAT',
      'Block 0 does not contain valid GTA III script magic (SCR\\0) at offset 0xC0.'
    );
  }

  // SimpleVariables
  b0Reader.seek(0x04);
  const lastMissionPassed = b0Reader.readUtf16String(48).trim();
  const currentLevel = readSafeUint32(b0View, 0x48) ?? 1;
  const currentIsland = gta3LevelToIsland(currentLevel);
  const clockHours = b0View.byteLength > 0x60 ? b0View.getUint8(0x60) : 0;
  const clockMinutes = b0View.byteLength > 0x61 ? b0View.getUint8(0x61) : 0;
  const gameClock = formatClock(clockHours, clockMinutes);

  const collectedIds = new Set<string>();

  // ScriptData unique stunt jump flags
  const variableSize = readSafeUint32(b0View, 0xc8) ?? 0;
  const jumpFlagsRelOffset = SCRIPT_JUMP_FLAG_OFFSETS[variableSize];
  const scriptSpaceBase = 0xcc;
  let uniqueJumpsFromScript = 0;

  if (jumpFlagsRelOffset !== undefined) {
    const tableOffset = scriptSpaceBase + jumpFlagsRelOffset;
    if (tableOffset + GTA3_JUMP_IDS.length * 4 <= block0.data.byteLength) {
      for (let index = 0; index < GTA3_JUMP_IDS.length; index++) {
        const scriptId = GTA3_JUMP_IDS[index];
        if (scriptId === undefined) continue;
        const flag = b0View.getUint32(tableOffset + (scriptId - 1) * 4, true);
        if (flag === 1) {
          collectedIds.add(`unique_stunt_${index + 1}`);
          uniqueJumpsFromScript += 1;
        }
      }
    } else {
      warnings.push('Script jump flag table extends beyond Block 0 bounds.');
    }
  } else {
    warnings.push(`Unrecognized script variableSize: 0x${variableSize.toString(16)}.`);
  }

  // Garages (Block 2) & Cranes (Block 6)
  let garage1 = 0;
  let garage2 = 0;
  let garage3 = 0;

  const block6 = blocks[6];
  if (block6 && block6.size >= 12) {
    const cranesView = new DataView(block6.data);
    garage1 = cranesView.getUint32(8, true) & 0x7f;
  } else {
    warnings.push('Block 6 (Cranes) missing or truncated; garage_1 set to 0.');
  }

  const block2 = blocks[2];
  if (block2 && block2.size >= 36) {
    const garagesView = new DataView(block2.data);
    garage2 = garagesView.getUint32(28, true) & 0xffff;
    garage3 = garagesView.getUint32(32, true) & 0xffff;
  } else {
    warnings.push('Block 2 (Garages) missing or truncated; garage_2/garage_3 set to 0.');
  }

  const garageBitmasks: Record<string, number> = {
    garage_1: garage1,
    garage_2: garage2,
    garage_3: garage3,
  };

  let garageVehiclesDelivered = 0;
  for (const garage of GTA3_GARAGES) {
    const mask = garageBitmasks[garage.id] ?? 0;
    garageVehiclesDelivered += countSetBits(mask, garage.bitmaskWidth);
  }

  // Pre-filter markers for fast lookup & island totals
  const hiddenPackageMarkers = GTA3_MARKERS.filter((m) => m.category === 'hidden_packages');
  const rampageMarkers = GTA3_MARKERS.filter((m) => m.category === 'rampage');
  const stuntMarkers = GTA3_MARKERS.filter((m) => m.category === 'unique_stunt');
  const challengeMarkers = GTA3_MARKERS.filter((m) => m.category === 'challenges');
  const rampagePairs = buildRampagePairGroups(rampageMarkers);

  // Pickups (Block 7)
  const activeRampagePairIds = new Set<string>();
  const activeHiddenPackageIds = new Set<string>();
  const matchedHiddenPackageIds = new Set<string>();
  let sawAnyHiddenPackagePickup = false;

  const block7 = blocks[7];
  if (block7 && block7.size >= 132) {
    const pView = new DataView(block7.data);
    const pickupCount = Math.min(
      MAX_PICKUP_SLOTS,
      Math.floor((block7.size - 132) / PICKUP_STRUCT_SIZE)
    );

    for (let i = 0; i < pickupCount; i++) {
      const base = 4 + i * PICKUP_STRUCT_SIZE;
      if (base + PICKUP_STRUCT_SIZE > pView.byteLength) {
        break;
      }

      const type = pView.getUint8(base);
      const collected = pView.getUint8(base + 1) !== 0;
      const modelId = pView.getInt16(base + 12, true);
      const x = pView.getFloat32(base + 16, true);
      const y = pView.getFloat32(base + 20, true);

      const isHiddenPackage =
        type === PICKUP_TYPE_COLLECTABLE1 ||
        (type === PICKUP_TYPE_NONE && collected && modelId === MODEL_HIDDEN_PACKAGE);

      if (isHiddenPackage) {
        sawAnyHiddenPackagePickup = true;
        const mapped = gta3WorldToMap(x, y);
        const matched = findNearestMarker(mapped.lat, mapped.lng, hiddenPackageMarkers);
        if (matched) {
          if (collected) {
            matchedHiddenPackageIds.add(matched.id);
            collectedIds.add(matched.id);
          } else {
            activeHiddenPackageIds.add(matched.id);
          }
        }
        continue;
      }

      const isActiveRampage =
        modelId === MODEL_RAMPAGE && type === PICKUP_TYPE_ONCE && !collected;
      if (isActiveRampage) {
        const mapped = gta3WorldToMap(x, y);
        const matched = findNearestMarker(mapped.lat, mapped.lng, rampageMarkers);
        if (matched) {
          const pairId = matched.pairId ?? matched.id.replace(/_f$/, '');
          activeRampagePairIds.add(pairId);
        }
      }
    }

    // Active-vs-absent fallback: handle real saves where collected packages were purged from the pool.
    if (sawAnyHiddenPackagePickup && activeHiddenPackageIds.size > 0) {
      for (const hp of hiddenPackageMarkers) {
        if (!activeHiddenPackageIds.has(hp.id)) {
          matchedHiddenPackageIds.add(hp.id);
          collectedIds.add(hp.id);
        }
      }
    }

    // Any rampage pair without an active pickup at either trigger is completed: mark BOTH markers.
    for (const pair of rampagePairs) {
      if (!activeRampagePairIds.has(pair.pairId)) {
        for (const marker of pair.markers) {
          collectedIds.add(marker.id);
        }
      }
    }
  } else {
    warnings.push('Block 7 (Pickups) missing or truncated; packages and rampages not parsed.');
  }

  // PlayerInfo (Block 16) - optional safe read for cash
  let money = 0;
  const block16 = blocks[16];
  if (block16 && block16.size >= 8) {
    const playerView = new DataView(block16.data);
    const rawMoney = readSafeInt32(playerView, 0x04);
    if (rawMoney !== null && rawMoney >= 0) {
      money = rawMoney;
    }
  }

  // Stats (Block 17)
  let peopleKilled = 0;
  let progressMade = 0;
  let totalProgress = 154;
  let daysPassed = 0;
  let uniqueJumpsFound = uniqueJumpsFromScript;
  let totalUniqueJumps = stuntMarkers.length;
  let missionsPassed = 0;
  let totalMissions = 73;
  let rampagesPassed = rampagePairs.length - activeRampagePairIds.size;
  let totalRampages = rampagePairs.length;
  let challengesPassed = 0;

  const block17 = blocks[17];
  if (block17 && block17.size >= 424) {
    const sView = new DataView(block17.data);
    peopleKilled = Math.max(0, readSafeInt32(sView, 4) ?? 0);
    progressMade = Math.max(0, readSafeInt32(sView, 116) ?? 0);
    const rawTotalProgress = readSafeInt32(sView, 120) ?? 0;
    totalProgress = rawTotalProgress > 0 ? rawTotalProgress : 154;
    daysPassed = Math.max(0, readSafeInt32(sView, 156) ?? 0);

    const rawUniqueFound = readSafeInt32(sView, 180);
    if (rawUniqueFound !== null && rawUniqueFound >= 0) {
      uniqueJumpsFound = rawUniqueFound;
    }
    const rawTotalUnique = readSafeInt32(sView, 184);
    if (rawTotalUnique !== null && rawTotalUnique > 0) {
      totalUniqueJumps = rawTotalUnique;
    }

    missionsPassed = Math.max(0, readSafeInt32(sView, 192) ?? 0);
    const rawRampagesPassed = readSafeInt32(sView, 312);
    if (rawRampagesPassed !== null && rawRampagesPassed >= 0) {
      rampagesPassed = rawRampagesPassed;
    }
    const rawTotalRampages = readSafeInt32(sView, 316);
    if (rawTotalRampages !== null && rawTotalRampages > 0) {
      totalRampages = rawTotalRampages;
    }
    const rawTotalMissions = readSafeInt32(sView, 320);
    if (rawTotalMissions !== null && rawTotalMissions > 0) {
      totalMissions = rawTotalMissions;
    }

    for (let i = 0; i < GTA3_CHALLENGE_OFFSETS.length; i++) {
      const offset = GTA3_CHALLENGE_OFFSETS[i];
      if (offset === undefined) continue;
      const val = readSafeInt32(sView, offset);
      if (val !== null && val > 0) {
        collectedIds.add(`challange_${i + 1}`);
        challengesPassed += 1;
      }
    }
  } else {
    warnings.push('Block 17 (Stats) missing or truncated; summary stats defaulted.');
  }

  // Compute accurate per-island breakdown strictly from GTA3_MARKERS
  const byIsland = createEmptyIslandBreakdown();

  for (const marker of hiddenPackageMarkers) {
    const island = normalizeIsland(marker.island);
    byIsland[island].packagesTotal += 1;
    if (collectedIds.has(marker.id)) {
      byIsland[island].packagesFound += 1;
    }
  }

  for (const pair of rampagePairs) {
    const primary = pair.markers.find((m) => !m.isAltSpawn) ?? pair.markers[0];
    if (!primary) continue;
    const island = normalizeIsland(primary.island);
    byIsland[island].rampagesTotal += 1;
    if (collectedIds.has(primary.id)) {
      byIsland[island].rampagesFound += 1;
    }
  }

  for (const marker of stuntMarkers) {
    const island = normalizeIsland(marker.island);
    byIsland[island].stuntsTotal += 1;
    if (collectedIds.has(marker.id)) {
      byIsland[island].stuntsFound += 1;
    }
  }

  const clampedProgress =
    totalProgress > 0
      ? Math.min(100, Math.max(0, Math.round((progressMade / totalProgress) * 10000) / 100))
      : 0;

  const parseTimeMs = Math.round((nowMs() - startTime) * 100) / 100;

  return {
    collectedMarkerIds: Array.from(collectedIds),
    garageBitmasks,
    telemetry: {
      format,
      fileName,
      fileSizeBytes: buffer.byteLength,
      parseTimeMs,
      lastMissionPassed,
      currentIsland,
      gameClock,
      money,
      progressMade,
      totalProgress,
      progressPercent: clampedProgress,
      missionsPassed,
      totalMissions,
      uniqueJumpsFound,
      totalUniqueJumps,
      rampagesPassed,
      totalRampages,
      hiddenPackagesFound: matchedHiddenPackageIds.size,
      totalHiddenPackages: hiddenPackageMarkers.length,
      challengesPassed,
      totalChallenges: challengeMarkers.length,
      garageVehiclesDelivered,
      totalGarageVehicles: GTA3_TOTAL_GARAGE_VEHICLES,
      peopleKilled,
      daysPassed,
      byIsland,
    },
    warnings,
    parsedAtIso: new Date().toISOString(),
  };
}

export const gta3SaveParser: SaveParserAdapter = {
  gameId: 'gta3-de',
  acceptedExtensions: ['.sav', '.b'],
  parse: parseGta3Save,
};
