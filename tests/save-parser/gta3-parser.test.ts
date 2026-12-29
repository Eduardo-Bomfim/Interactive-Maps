import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  SaveParserError,
} from '@/core/save-parser/types';
import { BinaryReader } from '@/core/save-parser/binary-reader';
import { isGvasBuffer, unwrapGvasPayload } from '@/core/save-parser/gvas-unwrapper';
import {
  formatGta3MissionName,
  gta3SaveParser,
  isGsgDefinitiveBuffer,
  parseGta3Save,
} from '@/games/gta3-de/save-parser/gta3-parser';
import {
  generateDemoClassicSave,
  generateDemoGsgDeSave,
  generateDemoGvasSave,
} from '@/games/gta3-de/save-parser/demo-save-generator';
import { gta3WorldToMap, gta3MapToWorld } from '@/games/gta3-de/coordinates';
import { GTA3_MARKERS } from '@/games/gta3-de/data/generated-markers';

function countCategory(ids: readonly string[], prefix: string): number {
  return ids.filter((id) => id.startsWith(prefix)).length;
}

describe('BinaryReader', () => {
  it('reads little-endian primitives and FStrings within bounds', () => {
    const buf = new ArrayBuffer(32);
    const view = new DataView(buf);
    view.setUint8(0, 0xab);
    view.setUint8(1, 1);
    view.setInt16(2, -1234, true);
    view.setUint16(4, 54321, true);
    view.setInt32(6, -987654, true);
    view.setUint32(10, 0xdeadbeef, true);
    view.setFloat32(14, 3.5, true);
    // FString "Hi\0" -> length 3
    view.setInt32(18, 3, true);
    view.setUint8(22, 0x48); // 'H'
    view.setUint8(23, 0x69); // 'i'
    view.setUint8(24, 0x00);

    const reader = new BinaryReader(buf);
    expect(reader.readUint8()).toBe(0xab);
    expect(reader.readBool()).toBe(true);
    expect(reader.readInt16()).toBe(-1234);
    expect(reader.readUint16()).toBe(54321);
    expect(reader.readInt32()).toBe(-987654);
    expect(reader.readUint32()).toBe(0xdeadbeef);
    expect(reader.readFloat32()).toBeCloseTo(3.5, 5);
    expect(reader.readFString()).toBe('Hi');
    expect(reader.position).toBe(25);
    expect(reader.remaining).toBe(7);
  });

  it('reads UTF-16LE null-terminated strings and throws TRUNCATED_FILE on overflow', () => {
    const buf = new ArrayBuffer(12);
    const view = new DataView(buf);
    const text = 'Test';
    for (let i = 0; i < text.length; i++) {
      view.setUint16(i * 2, text.charCodeAt(i), true);
    }
    view.setUint16(8, 0, true);

    const reader = new BinaryReader(buf);
    expect(reader.readUtf16String(12)).toBe('Test');
    expect(() => reader.readUint8()).toThrow(SaveParserError);
    try {
      reader.readUint32();
    } catch (err) {
      expect(err).toBeInstanceOf(SaveParserError);
      expect((err as SaveParserError).code).toBe('TRUNCATED_FILE');
    }
  });
});

describe('GVAS unwrapper', () => {
  it('detects GVAS magic accurately', () => {
    const gvas = generateDemoGvasSave('fresh');
    const classic = generateDemoClassicSave('fresh');
    expect(isGvasBuffer(gvas)).toBe(true);
    expect(isGvasBuffer(classic)).toBe(false);
    expect(isGvasBuffer(new ArrayBuffer(2))).toBe(false);
  });

  it('unwraps standard GVAS property stream', () => {
    const gvas = generateDemoGvasSave('midgame-68');
    const result = unwrapGvasPayload(gvas);
    expect(result.method).toBe('property-stream');
    expect(result.propertyName).toBe('RawData');
    expect(result.payload.byteLength).toBeGreaterThan(32768);
  });

  it('falls back to SCR\\0 signature scan when wrapped in an unrecognized UE4 property', () => {
    const gvas = generateDemoGvasSave('midgame-68', {
      customPropertyName: 'UnknownCustomBlob',
    });
    const result = unwrapGvasPayload(gvas);
    expect(result.method).toBe('signature-scan');
    expect(result.payload.byteLength).toBeGreaterThan(32768);

    const parsed = parseGta3Save(gvas, 'GTA3SF1.sav');
    expect(parsed.telemetry.format).toBe('definitive-edition-gvas');
    expect(parsed.telemetry.hiddenPackagesFound).toBe(68);
    expect(parsed.telemetry.rampagesPassed).toBe(13);
    expect(parsed.telemetry.uniqueJumpsFound).toBe(14);
  });
});

describe('GTA III save parser adapter', () => {
  it('exposes expected adapter metadata', () => {
    expect(gta3SaveParser.gameId).toBe('gta3-de');
    expect(gta3SaveParser.acceptedExtensions).toEqual(['.sav', '.b']);
  });

  it('parses GVAS midgame-68 preset with exact counts and zero warnings', () => {
    const buffer = generateDemoGvasSave('midgame-68');
    const result = gta3SaveParser.parse(buffer, 'GTA3SF2.sav');

    expect(result.warnings).toEqual([]);
    expect(result.telemetry.format).toBe('definitive-edition-gvas');
    expect(result.telemetry.fileName).toBe('GTA3SF2.sav');
    expect(result.telemetry.fileSizeBytes).toBe(buffer.byteLength);
    expect(result.telemetry.lastMissionPassed).toBe('A Drop in the Ocean');
    expect(result.telemetry.currentIsland).toBe('staunton');
    expect(result.telemetry.gameClock).toBe('21:42');
    expect(result.telemetry.money).toBe(485200);
    expect(result.telemetry.hiddenPackagesFound).toBe(68);
    expect(result.telemetry.totalHiddenPackages).toBe(100);
    expect(result.telemetry.rampagesPassed).toBe(13);
    expect(result.telemetry.totalRampages).toBe(20);
    expect(result.telemetry.uniqueJumpsFound).toBe(14);
    expect(result.telemetry.totalUniqueJumps).toBe(20);
    expect(result.telemetry.challengesPassed).toBe(5);
    expect(result.telemetry.totalChallenges).toBe(8);
    expect(result.telemetry.garageVehiclesDelivered).toBe(26);
    expect(result.telemetry.totalGarageVehicles).toBe(39);

    // Island breakdown from GTA3_MARKERS
    expect(result.telemetry.byIsland.portland.packagesFound).toBe(28);
    expect(result.telemetry.byIsland.portland.packagesTotal).toBe(33);
    expect(result.telemetry.byIsland.staunton.packagesFound).toBe(26);
    expect(result.telemetry.byIsland.staunton.packagesTotal).toBe(36);
    expect(result.telemetry.byIsland.shoreside.packagesFound).toBe(14);
    expect(result.telemetry.byIsland.shoreside.packagesTotal).toBe(31);

    // Marker ID checks
    expect(countCategory(result.collectedMarkerIds, 'hidden_package_')).toBe(68);
    // 13 completed rampage pairs = 26 markers (both rampage_X and rampage_X_f)
    expect(countCategory(result.collectedMarkerIds, 'rampage_')).toBe(26);
    expect(countCategory(result.collectedMarkerIds, 'unique_stunt_')).toBe(14);
    expect(countCategory(result.collectedMarkerIds, 'challange_')).toBe(5);

    // Verify dual-trigger pairing: if rampage_X is collected, rampage_X_f is also collected
    const collectedSet = new Set(result.collectedMarkerIds);
    for (let i = 1; i <= 20; i++) {
      const a = collectedSet.has(`rampage_${i}`);
      const b = collectedSet.has(`rampage_${i}_f`);
      expect(a).toBe(b);
    }

    // Garage bitmasks: Crane 7/7 (0x7F), Harbor 12/16 (0x0FFF), Shoreside 7/16 (0x007F)
    expect(result.garageBitmasks['garage_1']).toBe(0x7f);
    expect(result.garageBitmasks['garage_2']).toBe(0x0fff);
    expect(result.garageBitmasks['garage_3']).toBe(0x007f);
  });

  it('parses GVAS near-100 preset with exact counts and zero warnings', () => {
    const buffer = generateDemoGvasSave('near-100');
    const result = gta3SaveParser.parse(buffer, 'GTA3SF8.sav');

    expect(result.warnings).toEqual([]);
    expect(result.telemetry.format).toBe('definitive-edition-gvas');
    expect(result.telemetry.currentIsland).toBe('shoreside');
    expect(result.telemetry.lastMissionPassed).toBe('Ransom');
    expect(result.telemetry.gameClock).toBe('06:15');
    expect(result.telemetry.money).toBe(2140850);
    expect(result.telemetry.hiddenPackagesFound).toBe(96);
    expect(result.telemetry.rampagesPassed).toBe(19);
    expect(result.telemetry.uniqueJumpsFound).toBe(19);
    expect(result.telemetry.challengesPassed).toBe(7);
    expect(result.telemetry.garageVehiclesDelivered).toBe(37);
    expect(countCategory(result.collectedMarkerIds, 'hidden_package_')).toBe(96);
    expect(countCategory(result.collectedMarkerIds, 'rampage_')).toBe(38);
    expect(countCategory(result.collectedMarkerIds, 'unique_stunt_')).toBe(19);
    expect(countCategory(result.collectedMarkerIds, 'challange_')).toBe(7);
  });

  it('parses GVAS fresh preset with 0% progress and zero warnings', () => {
    const buffer = generateDemoGvasSave('fresh');
    const result = gta3SaveParser.parse(buffer, 'GTA3SF1.sav');

    expect(result.warnings).toEqual([]);
    expect(result.telemetry.format).toBe('definitive-edition-gvas');
    expect(result.telemetry.currentIsland).toBe('portland');
    expect(result.telemetry.money).toBe(0);
    expect(result.telemetry.hiddenPackagesFound).toBe(0);
    expect(result.telemetry.rampagesPassed).toBe(0);
    expect(result.telemetry.uniqueJumpsFound).toBe(0);
    expect(result.telemetry.challengesPassed).toBe(0);
    expect(result.telemetry.garageVehiclesDelivered).toBe(0);
    expect(result.collectedMarkerIds).toEqual([]);
    expect(result.garageBitmasks).toEqual({ garage_1: 0, garage_2: 0, garage_3: 0 });
  });

  it('parses classic RenderWare .b save files directly', () => {
    const buffer = generateDemoClassicSave('midgame-68');
    const result = gta3SaveParser.parse(buffer, 'GTA3sf1.b');

    expect(result.warnings).toEqual([]);
    expect(result.telemetry.format).toBe('classic-renderware');
    expect(result.telemetry.hiddenPackagesFound).toBe(68);
    expect(result.telemetry.rampagesPassed).toBe(13);
    expect(result.telemetry.uniqueJumpsFound).toBe(14);
    expect(result.telemetry.challengesPassed).toBe(5);
    expect(result.telemetry.garageVehiclesDelivered).toBe(26);
    expect(result.telemetry.lastMissionPassed).toBe('A Drop in the Ocean');
    expect(result.telemetry.money).toBe(485200);
  });

  it('completes parsing well under 50ms', () => {
    const buffer = generateDemoGvasSave('near-100');
    const result = gta3SaveParser.parse(buffer, 'GTA3SF8.sav');
    expect(result.telemetry.parseTimeMs).toBeLessThan(50);
  });

  it('throws typed SaveParserError on empty, invalid, truncated, and random buffers', () => {
    // Empty file
    expect(() => gta3SaveParser.parse(new ArrayBuffer(0), 'empty.sav')).toThrow(SaveParserError);
    try {
      gta3SaveParser.parse(new ArrayBuffer(0), 'empty.sav');
    } catch (err) {
      expect((err as SaveParserError).code).toBe('EMPTY_FILE');
    }

    // Truncated header
    const tiny = new ArrayBuffer(16);
    new DataView(tiny).setUint32(0, 0x53415647, true); // GVAS
    try {
      gta3SaveParser.parse(tiny, 'tiny.sav');
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(SaveParserError);
      expect(['TRUNCATED_FILE', 'ENCRYPTED_OR_UNSUPPORTED']).toContain(
        (err as SaveParserError).code
      );
    }

    // Invalid magic / garbage bytes
    const garbage = new Uint8Array(256);
    for (let i = 0; i < garbage.length; i++) {
      garbage[i] = (i * 73 + 19) & 0xff;
    }
    try {
      gta3SaveParser.parse(garbage.buffer, 'garbage.b');
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(SaveParserError);
      expect(['INVALID_FORMAT', 'CORRUPTED_BLOCK', 'TRUNCATED_FILE']).toContain(
        (err as SaveParserError).code
      );
    }

    // Encrypted/unsupported GVAS with no valid payload or SCR\0 signature
    const fakeGvas = new Uint8Array(512);
    new DataView(fakeGvas.buffer).setUint32(0, 0x53415647, true); // GVAS
    new DataView(fakeGvas.buffer).setUint32(4, 2, true); // saveGameVersion
    new DataView(fakeGvas.buffer).setUint32(8, 522, true); // packageVersion
    new DataView(fakeGvas.buffer).setUint16(12, 4, true); // engineMajor
    new DataView(fakeGvas.buffer).setUint16(14, 27, true); // engineMinor
    new DataView(fakeGvas.buffer).setUint16(16, 2, true); // enginePatch
    new DataView(fakeGvas.buffer).setUint32(18, 0, true); // engineChangelist
    new DataView(fakeGvas.buffer).setInt32(22, 1, true); // engineBranch ""
    new DataView(fakeGvas.buffer).setUint8(26, 0);
    new DataView(fakeGvas.buffer).setUint32(27, 3, true); // customFormatVersion
    new DataView(fakeGvas.buffer).setUint32(31, 0, true); // customFormatCount
    new DataView(fakeGvas.buffer).setInt32(35, 1, true); // saveGameClassName ""
    new DataView(fakeGvas.buffer).setUint8(39, 0);
    new DataView(fakeGvas.buffer).setInt32(40, 5, true); // "None\0"
    fakeGvas.set([0x4e, 0x6f, 0x6e, 0x65, 0x00], 44);
    try {
      gta3SaveParser.parse(fakeGvas.buffer, 'encrypted.sav');
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(SaveParserError);
      expect((err as SaveParserError).code).toBe('ENCRYPTED_OR_UNSUPPORTED');
    }
  });
});

describe('GTA III Definitive Edition real 0xFF00FF00 format', () => {
  it('detects GSG DE magic and parses midgame-68 preset cleanly', () => {
    const buffer = generateDemoGsgDeSave('midgame-68');
    expect(isGsgDefinitiveBuffer(buffer)).toBe(true);

    const result = gta3SaveParser.parse(buffer, 'GTA3SF1.sav');
    expect(result.warnings).toEqual([]);
    expect(result.telemetry.format).toBe('definitive-edition-gsg');
    expect(result.telemetry.hiddenPackagesFound).toBe(68);
    expect(result.telemetry.rampagesPassed).toBe(13);
    expect(result.telemetry.uniqueJumpsFound).toBe(14);
    expect(result.telemetry.challengesPassed).toBe(5);
    expect(result.telemetry.garageVehiclesDelivered).toBe(26);
    expect(result.telemetry.money).toBe(485200);
    expect(result.telemetry.currentIsland).toBe('staunton');
    expect(result.telemetry.lastMissionPassed).toBe('A Drop in the Ocean');
    expect(result.telemetry.gameClock).toBe('21:42');
  });

  it('parses local real user GTA3sf6.sav accurately when present', () => {
    const realPath = path.resolve(process.cwd(), 'GTA3sf6.sav');
    if (!fs.existsSync(realPath)) {
      return;
    }
    const raw = fs.readFileSync(realPath);
    const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    const result = gta3SaveParser.parse(buffer, 'GTA3sf6.sav');

    expect(result.warnings).toEqual([]);
    expect(result.telemetry.format).toBe('definitive-edition-gsg');
    expect(result.telemetry.hiddenPackagesFound).toBe(70);
    expect(result.telemetry.rampagesPassed).toBe(14);
    expect(result.telemetry.uniqueJumpsFound).toBe(11);
    expect(result.telemetry.challengesPassed).toBe(7);
    expect(result.telemetry.garageVehiclesDelivered).toBe(18);
    expect(result.telemetry.money).toBe(2281673);
    expect(result.telemetry.currentIsland).toBe('shoreside');
    expect(result.telemetry.lastMissionPassed).toBe('Rumpo Rampage');
    expect(result.telemetry.gameClock).toBe('02:51');
    expect(result.telemetry.progressPercent).toBeCloseTo(65.58, 1);
  });
});

describe('GTA III mission name decoding and GXT mapping', () => {
  function replaceGsgHeaderMission(
    baseBuffer: ArrayBuffer,
    encodedMissionLen: number,
    missionBytes: Uint8Array
  ): ArrayBuffer {
    const base = new Uint8Array(baseBuffer);
    const baseView = new DataView(baseBuffer);
    const oldLen = baseView.getInt32(0x24, true);
    const oldByteLen = oldLen > 0 ? oldLen : -oldLen * 2;
    const oldAfter = 0x28 + oldByteLen;
    const rest = base.subarray(oldAfter);

    const out = new Uint8Array(0x28 + missionBytes.byteLength + rest.byteLength);
    out.set(base.subarray(0, 0x24), 0);
    new DataView(out.buffer).setInt32(0x24, encodedMissionLen, true);
    out.set(missionBytes, 0x28);
    out.set(rest, 0x28 + missionBytes.byteLength);
    return out.buffer;
  }

  function writeGsgStatsMissionKey(buffer: ArrayBuffer, key: string): void {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    const scrIdx = bytes.findIndex(
      (_, i) =>
        bytes[i] === 0x53 &&
        bytes[i + 1] === 0x43 &&
        bytes[i + 2] === 0x52 &&
        bytes[i + 3] === 0x00
    );
    const scrSize = view.getUint32(scrIdx + 4, true);
    let cursor = scrIdx + 8 + scrSize;
    for (let idx = 0; idx <= 16 && cursor + 4 <= buffer.byteLength; idx++) {
      const size = view.getUint32(cursor, true);
      if (idx === 16) {
        const start = cursor + 4 + 412;
        bytes.fill(0, start, start + 8);
        for (let i = 0; i < key.length && i < 8; i++) {
          bytes[start + i] = key.charCodeAt(i) & 0x7f;
        }
        return;
      }
      cursor += 4 + size;
    }
  }

  it('maps verified GTA III GXT keys accurately (including fixed FM/AS/RC/HM/T4X4 keys)', () => {
    const expected: ReadonlyArray<readonly [string, string]> = [
      ['LM1', "Luigi's Girls"],
      ['JM3', 'Van Heist'],
      ['TM5', 'Blow Fish'],
      ['FM1', 'Chaperone'],
      ['FM21', 'Bomb Da Base: Act I'],
      ['FM4', 'Last Requests'],
      ['MEA2', 'The Thieves'],
      ['DIAB1', 'Turismo'],
      ['AM1', 'Sayonara Salvatore'],
      ['KM1', 'Kanbu Bust-out'],
      ['RM6', 'Marked Man'],
      ['YD1', 'Bling-Bling Scramble'],
      ['LOVE3', 'A Drop in the Ocean'],
      ['AS1', 'Bait'],
      ['AS3', 'S.A.M.'],
      ['CAT1', 'Ransom'],
      ['CAT2', 'The Exchange'],
      ['HM_1', 'Uzi Money'],
      ['RC3', 'Casino Calamity'],
      ['RC4', 'Rumpo Rampage'],
      ['T4X4_1', 'Patriot Playground'],
      ['MM_1', 'Multistorey Mayhem'],
    ];

    for (const [key, title] of expected) {
      expect(formatGta3MissionName(key)).toBe(title);
    }
  });

  it('heals legacy persisted mission labels and strips GXT color/control tags', () => {
    expect(formatGta3MissionName('Patriot Playground (FM1)')).toBe('Chaperone');
    expect(formatGta3MissionName('Sayonara Salvatore (AS1)')).toBe('Bait');
    expect(formatGta3MissionName('Rumpo Rampage (RC4)')).toBe('Rumpo Rampage');
    expect(formatGta3MissionName('~g~The Exchange~w~\x01')).toBe('The Exchange');
    expect(formatGta3MissionName('  ~r~Uzi  Money~s~\uFFFD\0ignored')).toBe('Uzi Money');
  });

  it('decodes negative-length UE4 UTF-16LE FString header without corrupting alignment', () => {
    const base = generateDemoGsgDeSave('midgame-68');
    writeGsgStatsMissionKey(base, '');

    const text = 'Última Missão\0';
    const utf16Bytes = new Uint8Array(text.length * 2);
    const tView = new DataView(utf16Bytes.buffer);
    for (let i = 0; i < text.length; i++) {
      tView.setUint16(i * 2, text.charCodeAt(i), true);
    }

    const patched = replaceGsgHeaderMission(base, -text.length, utf16Bytes);
    const result = parseGta3Save(patched, 'utf16.sav');

    expect(result.telemetry.lastMissionPassed).toBe('Última Missão');
    expect(result.telemetry.currentIsland).toBe('staunton');
    expect(result.telemetry.gameClock).toBe('21:42');
  });

  it('decodes UTF-8 accented mission names at 0x24 without mojibake', () => {
    const base = generateDemoGsgDeSave('midgame-68');
    writeGsgStatsMissionKey(base, '');

    const encoded = new TextEncoder().encode('Missão Concluída\0');
    const patched = replaceGsgHeaderMission(base, encoded.byteLength, encoded);
    const result = parseGta3Save(patched, 'utf8.sav');

    expect(result.telemetry.lastMissionPassed).toBe('Missão Concluída');
    expect(result.telemetry.currentIsland).toBe('staunton');
    expect(result.telemetry.gameClock).toBe('21:42');
  });

  it('falls back to Block 16 Stats offset 412 when header mission string is empty', () => {
    const base = generateDemoGsgDeSave('midgame-68');
    writeGsgStatsMissionKey(base, 'FM1');

    const emptyNull = new Uint8Array([0]);
    const patched = replaceGsgHeaderMission(base, 1, emptyNull);
    const result = parseGta3Save(patched, 'fallback.sav');

    expect(result.telemetry.lastMissionPassed).toBe('Chaperone');
    expect(result.telemetry.currentIsland).toBe('staunton');
    expect(result.telemetry.gameClock).toBe('21:42');
  });
});

describe('GTA III coordinate conversion', () => {
  it('round-trips world <-> map coordinates accurately across all 3 islands', () => {
    const samples = GTA3_MARKERS.filter((m) => m.category === 'hidden_packages');
    expect(samples.length).toBe(100);

    const islandsSeen = new Set<string>();
    for (const marker of samples) {
      islandsSeen.add(marker.island);
      const mapped = gta3WorldToMap(marker.worldX, marker.worldY);
      expect(mapped.lat).toBeCloseTo(marker.lat, 2);
      expect(mapped.lng).toBeCloseTo(marker.lng, 2);

      const back = gta3MapToWorld(mapped.lat, mapped.lng);
      expect(back.x).toBeCloseTo(marker.worldX, 4);
      expect(back.y).toBeCloseTo(marker.worldY, 4);
    }

    expect(islandsSeen).toEqual(new Set(['portland', 'staunton', 'shoreside']));
  });
});
