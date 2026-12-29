import { GVAS_MAGIC, RENDERWARE_SCRIPT_MAGIC } from '@/core/save-parser/gvas-unwrapper';
import type { IslandId, MarkerDefinition } from '@/core/types/game';
import { GTA3_MARKERS } from '../data/generated-markers';
import {
  GSG_DE_MAGIC,
  GTA3_CHALLENGE_OFFSETS,
  GTA3_DE_CHALLENGE_OFFSETS,
  GTA3_JUMP_IDS,
} from './gta3-parser';

export type DemoSavePreset = 'fresh' | 'midgame-68' | 'near-100';

export interface DemoGvasOptions {
  /**
   * When provided, writes an unrecognized UE4 property header before the raw save bytes
   * so unwrapGvasPayload exercises its SCR\0 signature-scan fallback path.
   */
  customPropertyName?: string;
}

interface PresetConfig {
  islandLevel: number;
  lastMissionPassed: string;
  clockHours: number;
  clockMinutes: number;
  money: number;
  packagesByIsland: Record<IslandId, number>;
  rampagesCompleted: number;
  stuntsCompleted: number;
  challengesCompleted: number;
  garage1Mask: number;
  garage2Mask: number;
  garage3Mask: number;
  progressMade: number;
  totalProgress: number;
  missionsPassed: number;
  totalMissions: number;
  peopleKilled: number;
  daysPassed: number;
}

const PRESET_CONFIGS: Record<DemoSavePreset, PresetConfig> = {
  fresh: {
    islandLevel: 1,
    lastMissionPassed: '',
    clockHours: 8,
    clockMinutes: 0,
    money: 0,
    packagesByIsland: { portland: 0, staunton: 0, shoreside: 0 },
    rampagesCompleted: 0,
    stuntsCompleted: 0,
    challengesCompleted: 0,
    garage1Mask: 0x00,
    garage2Mask: 0x0000,
    garage3Mask: 0x0000,
    progressMade: 0,
    totalProgress: 154,
    missionsPassed: 0,
    totalMissions: 73,
    peopleKilled: 0,
    daysPassed: 0,
  },
  'midgame-68': {
    islandLevel: 2,
    lastMissionPassed: 'A Drop in the Ocean',
    clockHours: 21,
    clockMinutes: 42,
    money: 485200,
    packagesByIsland: { portland: 28, staunton: 26, shoreside: 14 },
    rampagesCompleted: 13,
    stuntsCompleted: 14,
    challengesCompleted: 5,
    garage1Mask: 0x7f, // 7 / 7
    garage2Mask: 0x0fff, // 12 / 16
    garage3Mask: 0x007f, // 7 / 16 (total = 26 / 39)
    progressMade: 105,
    totalProgress: 154,
    missionsPassed: 48,
    totalMissions: 73,
    peopleKilled: 342,
    daysPassed: 19,
  },
  'near-100': {
    islandLevel: 3,
    lastMissionPassed: 'Ransom',
    clockHours: 6,
    clockMinutes: 15,
    money: 2140850,
    packagesByIsland: { portland: 33, staunton: 34, shoreside: 29 },
    rampagesCompleted: 19,
    stuntsCompleted: 19,
    challengesCompleted: 7,
    garage1Mask: 0x7f, // 7 / 7
    garage2Mask: 0xffff, // 16 / 16
    garage3Mask: 0x3fff, // 14 / 16 (total = 37 / 39)
    progressMade: 148,
    totalProgress: 154,
    missionsPassed: 71,
    totalMissions: 73,
    peopleKilled: 1284,
    daysPassed: 47,
  },
};

function concatBuffers(chunks: readonly Uint8Array[]): ArrayBuffer {
  let total = 0;
  for (const chunk of chunks) {
    total += chunk.byteLength;
  }
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  return out.buffer;
}

function encodeFString(value: string): Uint8Array {
  const byteLen = value.length + 1;
  const buf = new Uint8Array(4 + byteLen);
  const view = new DataView(buf.buffer);
  view.setInt32(0, byteLen, true);
  for (let i = 0; i < value.length; i++) {
    buf[4 + i] = value.charCodeAt(i) & 0x7f;
  }
  buf[4 + value.length] = 0;
  return buf;
}

function encodeUint32(value: number): Uint8Array {
  const buf = new Uint8Array(4);
  new DataView(buf.buffer).setUint32(0, value, true);
  return buf;
}

function encodeUint16(value: number): Uint8Array {
  const buf = new Uint8Array(2);
  new DataView(buf.buffer).setUint16(0, value, true);
  return buf;
}

function encodeInt64Low(value: number): Uint8Array {
  const buf = new Uint8Array(8);
  const view = new DataView(buf.buffer);
  view.setUint32(0, value, true);
  view.setInt32(4, 0, true);
  return buf;
}

function wrapBlock(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(4 + data.byteLength);
  new DataView(out.buffer).setUint32(0, data.byteLength, true);
  out.set(data, 4);
  return out;
}

function selectCollectedPackages(config: PresetConfig): Set<string> {
  const selected = new Set<string>();
  const islandCounts: Record<IslandId, number> = {
    portland: 0,
    staunton: 0,
    shoreside: 0,
  };

  for (const marker of GTA3_MARKERS) {
    if (marker.category !== 'hidden_packages') continue;
    const island: IslandId =
      marker.island === 'staunton' || marker.island === 'shoreside'
        ? marker.island
        : 'portland';
    if (islandCounts[island] < config.packagesByIsland[island]) {
      selected.add(marker.id);
      islandCounts[island] += 1;
    }
  }
  return selected;
}

function getPrimaryRampageMarkers(): MarkerDefinition[] {
  return GTA3_MARKERS.filter((m) => m.category === 'rampage' && !m.isAltSpawn);
}

function buildBlock0(config: PresetConfig): Uint8Array {
  const variableSize = 0x4364;
  const jumpFlagsRelOffset = 0xc3c;
  const scriptSpaceBase = 0xcc;
  const blockDataSize = scriptSpaceBase + variableSize;

  const data = new Uint8Array(blockDataSize);
  const view = new DataView(data.buffer);

  // Payload size (SimpleVariables length excluding script header or total payload marker)
  view.setUint32(0x00, blockDataSize - 4, true);

  // Last mission passed (UTF-16LE, up to 24 chars = 48 bytes at offset 0x04)
  const mission = config.lastMissionPassed.slice(0, 23);
  for (let i = 0; i < mission.length; i++) {
    view.setUint16(0x04 + i * 2, mission.charCodeAt(i), true);
  }

  // Current level (1=Portland, 2=Staunton, 3=Shoreside) at offset 0x48
  view.setUint32(0x48, config.islandLevel, true);

  // Game clock at 0x60 / 0x61
  view.setUint8(0x60, config.clockHours);
  view.setUint8(0x61, config.clockMinutes);

  // Script magic 'SCR\0' at 0xC0
  view.setUint32(0xc0, RENDERWARE_SCRIPT_MAGIC, true);
  view.setUint32(0xc4, variableSize, true);
  view.setUint32(0xc8, variableSize, true);

  // Mark the first N unique stunt jumps (marker index 0..N-1) at their real main.scm script slot (scriptId - 1)
  for (let index = 0; index < config.stuntsCompleted; index++) {
    const scriptId = GTA3_JUMP_IDS[index];
    if (scriptId !== undefined) {
      view.setUint32(scriptSpaceBase + jumpFlagsRelOffset + (scriptId - 1) * 4, 1, true);
    }
  }

  return data;
}

function buildBlock2Garages(config: PresetConfig): Uint8Array {
  const data = new Uint8Array(64);
  const view = new DataView(data.buffer);
  view.setUint32(0, 60, true);
  view.setUint32(28, config.garage2Mask & 0xffff, true);
  view.setUint32(32, config.garage3Mask & 0xffff, true);
  return data;
}

function buildBlock6Cranes(config: PresetConfig): Uint8Array {
  const data = new Uint8Array(32);
  const view = new DataView(data.buffer);
  view.setUint32(0, 28, true);
  view.setUint32(8, config.garage1Mask & 0x7f, true);
  return data;
}

function buildBlock7Pickups(config: PresetConfig): Uint8Array {
  const size = 4 + 336 * 0x1c + 128; // 9540 bytes (count formula yields 336)
  const data = new Uint8Array(size);
  const view = new DataView(data.buffer);
  view.setUint32(0, size - 4, true);

  const collectedPackages = selectCollectedPackages(config);
  let slot = 0;

  // Write all 100 hidden packages
  for (const marker of GTA3_MARKERS) {
    if (marker.category !== 'hidden_packages' || slot >= 336) continue;
    const base = 4 + slot * 0x1c;
    const isCollected = collectedPackages.has(marker.id);

    if (isCollected) {
      // Simulate real GTA III cleared pickup: type=0, collected=1, modelId=1321
      view.setUint8(base, 0);
      view.setUint8(base + 1, 1);
    } else {
      view.setUint8(base, 5);
      view.setUint8(base + 1, 0);
    }
    view.setInt16(base + 12, 1321, true);
    view.setFloat32(base + 16, marker.worldX, true);
    view.setFloat32(base + 20, marker.worldY, true);
    view.setFloat32(base + 24, 10, true);
    slot += 1;
  }

  // Write active rampage pickups for remaining uncompleted rampage pairs
  const primaryRampages = getPrimaryRampageMarkers();
  for (let i = config.rampagesCompleted; i < primaryRampages.length && slot < 336; i++) {
    const marker = primaryRampages[i];
    if (!marker) continue;
    const base = 4 + slot * 0x1c;
    view.setUint8(base, 3); // PICKUP_ONCE
    view.setUint8(base + 1, 0); // not collected (still active)
    view.setInt16(base + 12, 1392, true); // MODEL_RAMPAGE
    view.setFloat32(base + 16, marker.worldX, true);
    view.setFloat32(base + 20, marker.worldY, true);
    view.setFloat32(base + 24, 10, true);
    slot += 1;
  }

  return data;
}

function buildBlock16PlayerInfo(config: PresetConfig): Uint8Array {
  const data = new Uint8Array(64);
  const view = new DataView(data.buffer);
  view.setUint32(0, 60, true);
  view.setInt32(0x04, config.money, true);
  return data;
}

function buildBlock17Stats(config: PresetConfig): Uint8Array {
  const size = 424; // 4B payload size + 420B stats payload
  const data = new Uint8Array(size);
  const view = new DataView(data.buffer);
  view.setUint32(0, 420, true);

  view.setInt32(4, config.peopleKilled, true);
  view.setInt32(116, config.progressMade, true);
  view.setInt32(120, config.totalProgress, true);
  view.setInt32(156, config.daysPassed, true);
  view.setInt32(180, config.stuntsCompleted, true);
  view.setInt32(184, 20, true);
  view.setInt32(192, config.missionsPassed, true);
  view.setInt32(312, config.rampagesCompleted, true);
  view.setInt32(316, 20, true);
  view.setInt32(320, config.totalMissions, true);

  for (let i = 0; i < config.challengesCompleted; i++) {
    const offset = GTA3_CHALLENGE_OFFSETS[i];
    if (offset !== undefined) {
      view.setInt32(offset, 1, true);
    }
  }

  return data;
}

function buildFillerBlock(byteLength = 512): Uint8Array {
  const data = new Uint8Array(byteLength);
  new DataView(data.buffer).setUint32(0, byteLength - 4, true);
  return data;
}

export function generateDemoClassicSave(preset: DemoSavePreset): ArrayBuffer {
  const config = PRESET_CONFIGS[preset];
  const blockList: Uint8Array[] = [];

  for (let i = 0; i <= 17; i++) {
    if (i === 0) {
      blockList.push(wrapBlock(buildBlock0(config)));
    } else if (i === 1) {
      // Block 1 (Pools) — sized realistically so total save exceeds 32 KiB
      blockList.push(wrapBlock(buildFillerBlock(8192)));
    } else if (i === 2) {
      blockList.push(wrapBlock(buildBlock2Garages(config)));
    } else if (i === 6) {
      blockList.push(wrapBlock(buildBlock6Cranes(config)));
    } else if (i === 7) {
      blockList.push(wrapBlock(buildBlock7Pickups(config)));
    } else if (i === 16) {
      blockList.push(wrapBlock(buildBlock16PlayerInfo(config)));
    } else if (i === 17) {
      blockList.push(wrapBlock(buildBlock17Stats(config)));
    } else {
      blockList.push(wrapBlock(buildFillerBlock()));
    }
  }

  return concatBuffers(blockList);
}

export function generateDemoGvasSave(
  preset: DemoSavePreset,
  options?: DemoGvasOptions
): ArrayBuffer {
  const classicPayload = new Uint8Array(generateDemoClassicSave(preset));
  const chunks: Uint8Array[] = [
    encodeUint32(GVAS_MAGIC),
    encodeUint32(2), // saveGameVersion
    encodeUint32(522), // packageVersion
    encodeUint16(4), // engineMajor
    encodeUint16(27), // engineMinor
    encodeUint16(2), // enginePatch
    encodeUint32(0), // engineChangelist
    encodeFString('++UE4+Release-4.27'),
    encodeUint32(3), // customFormatVersion
    encodeUint32(0), // customFormatCount
    encodeFString('/Script/GameFramework.SaveGame'),
  ];

  if (options?.customPropertyName) {
    // Emit an unknown custom UE4 property tag followed by the raw RenderWare save bytes
    // so the property walker bails out and triggers the SCR\0 signature scanner.
    chunks.push(
      encodeFString(options.customPropertyName),
      encodeFString('UnknownCustomStructProperty'),
      encodeInt64Low(classicPayload.byteLength),
      new Uint8Array([0]), // hasGuid = false
      classicPayload,
      encodeFString('None')
    );
  } else {
    chunks.push(
      encodeFString('RawData'),
      encodeFString('ArrayProperty'),
      encodeInt64Low(4 + classicPayload.byteLength),
      encodeFString('ByteProperty'),
      new Uint8Array([0]), // hasGuid = false
      encodeUint32(classicPayload.byteLength),
      classicPayload,
      encodeFString('None')
    );
  }

  return concatBuffers(chunks);
}

/**
 * Generates a realistic GTA III: The Definitive Edition PC save matching the
 * verified Grove Street Games `0xFF00FF00` binary format (tested against GTA3sf6.sav).
 */
export function generateDemoGsgDeSave(preset: DemoSavePreset): ArrayBuffer {
  const config = PRESET_CONFIGS[preset];
  const collectedPackages = selectCollectedPackages(config);
  const primaryRampages = getPrimaryRampageMarkers();

  // Header (0x00..0x60)
  const missionCode =
    preset === 'midgame-68' ? 'LOVE3' : preset === 'near-100' ? 'CAT1' : '';
  const missionBytes = new Uint8Array(missionCode.length + 1);
  for (let i = 0; i < missionCode.length; i++) {
    missionBytes[i] = missionCode.charCodeAt(i) & 0x7f;
  }
  const headerLen = 0x28 + missionBytes.byteLength + 40;
  const header = new Uint8Array(headerLen);
  const hView = new DataView(header.buffer);
  hView.setUint32(0x00, GSG_DE_MAGIC, true);
  hView.setUint32(0x24, missionBytes.byteLength, true);
  header.set(missionBytes, 0x28);
  const after = 0x28 + missionBytes.byteLength;
  hView.setUint32(after + 4, config.islandLevel, true);
  hView.setUint8(after + 28, config.clockHours);
  hView.setUint8(after + 29, config.clockMinutes);

  // SCR\0 block (magic + scrBlockSize + varSize + 8B header + scriptSpace)
  const variableSize = 0x448c;
  const scrBlockSize = 12 + variableSize;
  const scr = new Uint8Array(8 + scrBlockSize);
  const scrView = new DataView(scr.buffer);
  scrView.setUint32(0, RENDERWARE_SCRIPT_MAGIC, true);
  scrView.setUint32(4, scrBlockSize, true);
  scrView.setUint32(8, variableSize, true);
  const scriptSpace = 20;
  scrView.setFloat32(scriptSpace + 0, 0.0625, true);
  scrView.setFloat32(scriptSpace + 4, 0.03125, true);
  scrView.setFloat32(scriptSpace + 8, 0.015625, true);
  for (let index = 0; index < config.stuntsCompleted; index++) {
    const scriptId = GTA3_JUMP_IDS[index];
    if (scriptId !== undefined) {
      scrView.setInt32(scriptSpace + 3192 + (scriptId - 1) * 4, 1, true);
    }
  }
  for (let i = 0; i < config.rampagesCompleted; i++) {
    scrView.setInt32(scriptSpace + 3512 + i * 4, 1, true);
  }

  // Block 1: Garages (no inner 4B size header)
  const blockGarages = new Uint8Array(64);
  const gView = new DataView(blockGarages.buffer);
  gView.setUint32(24, config.garage2Mask & 0xffff, true);
  gView.setUint32(28, config.garage3Mask & 0xffff, true);

  // Block 5: Cranes
  const blockCranes = new Uint8Array(32);
  new DataView(blockCranes.buffer).setUint32(4, config.garage1Mask & 0x7f, true);

  // Block 6: Pickups (336 * 0x1C bytes — active-only for uncollected HPs & rampages)
  const blockPickups = new Uint8Array(336 * 0x1c);
  const pView = new DataView(blockPickups.buffer);
  let slot = 0;
  for (const hp of GTA3_MARKERS) {
    if (hp.category !== 'hidden_packages') continue;
    if (!collectedPackages.has(hp.id) && slot < 336) {
      const base = slot * 0x1c;
      pView.setUint8(base, 5); // PICKUP_COLLECTABLE1
      pView.setUint8(base + 1, 0); // uncollected
      pView.setInt16(base + 12, 1321, true);
      pView.setFloat32(base + 16, hp.worldX, true);
      pView.setFloat32(base + 20, hp.worldY, true);
      slot += 1;
    }
  }
  for (let i = config.rampagesCompleted; i < primaryRampages.length && slot < 336; i++) {
    const ramp = primaryRampages[i];
    if (!ramp) continue;
    const base = slot * 0x1c;
    pView.setUint8(base, 3); // PICKUP_ONCE
    pView.setUint8(base + 1, 0); // active
    pView.setInt16(base + 12, 1392, true);
    pView.setFloat32(base + 16, ramp.worldX, true);
    pView.setFloat32(base + 20, ramp.worldY, true);
    slot += 1;
  }

  // Block 15: PlayerInfo
  const blockPlayerInfo = new Uint8Array(64);
  new DataView(blockPlayerInfo.buffer).setInt32(0, config.money, true);

  // Block 16: Stats
  const blockStats = new Uint8Array(468);
  const sView = new DataView(blockStats.buffer);
  sView.setInt32(0, config.peopleKilled, true);
  sView.setInt32(112, config.progressMade, true);
  sView.setInt32(116, config.totalProgress, true);
  sView.setInt32(148, config.daysPassed, true);
  sView.setInt32(176, config.stuntsCompleted, true);
  sView.setInt32(180, 20, true);
  sView.setInt32(188, config.missionsPassed, true);
  sView.setInt32(264, config.rampagesCompleted, true);
  sView.setInt32(268, 20, true);
  sView.setInt32(272, config.totalMissions, true);
  for (let i = 0; i < config.challengesCompleted; i++) {
    const off = GTA3_DE_CHALLENGE_OFFSETS[i];
    if (off !== undefined) sView.setInt32(off, 100 + i, true);
  }
  for (let i = 0; i < missionCode.length && i < 8; i++) {
    blockStats[412 + i] = missionCode.charCodeAt(i) & 0x7f;
  }

  const chunks: Uint8Array[] = [header, scr];
  for (let i = 0; i <= 16; i++) {
    if (i === 1) chunks.push(wrapBlock(blockGarages));
    else if (i === 5) chunks.push(wrapBlock(blockCranes));
    else if (i === 6) chunks.push(wrapBlock(blockPickups));
    else if (i === 15) chunks.push(wrapBlock(blockPlayerInfo));
    else if (i === 16) chunks.push(wrapBlock(blockStats));
    else chunks.push(wrapBlock(new Uint8Array(16)));
  }

  return concatBuffers(chunks);
}
