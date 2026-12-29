import { BinaryReader } from './binary-reader';
import { SaveParserError } from './types';

/** Little-endian uint32 for ASCII 'GVAS' (bytes 47 56 41 53). */
export const GVAS_MAGIC = 0x53415647;

/** Little-endian uint32 for RenderWare script header 'SCR\0' (bytes 53 43 52 00). */
export const RENDERWARE_SCRIPT_MAGIC = 0x00524353;

/** Offset from start of Classic RenderWare payload (block0Size u32) to 'SCR\0'. */
const SCR_SIGNATURE_BACK_OFFSET = 0xc4;

/** Minimum plausible embedded save payload size (32 KiB). */
const MIN_EMBEDDED_PAYLOAD_BYTES = 32768;

const PREFERRED_PAYLOAD_PROPERTY_NAMES: ReadonlySet<string> = new Set([
  'RawData',
  'SaveData',
  'SaveGameData',
  'Buffer',
  'Data',
  'Payload',
]);

export interface GvasUnwrapResult {
  payload: ArrayBuffer;
  method: 'property-stream' | 'signature-scan';
  gvasVersion?: number;
  propertyName?: string;
}

interface CandidatePayload {
  payload: ArrayBuffer;
  propertyName: string;
  isPreferred: boolean;
}

export function isGvasBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) return false;
  const view = new DataView(buffer);
  return view.getUint32(0, true) === GVAS_MAGIC;
}

function readInt64AsNumber(reader: BinaryReader): number {
  const low = reader.readUint32();
  const high = reader.readInt32();
  if (high !== 0) {
    throw new SaveParserError(
      'ENCRYPTED_OR_UNSUPPORTED',
      `Unsupported 64-bit property size (high=${high}, low=${low})`
    );
  }
  return low;
}

function readGuidBytes(reader: BinaryReader): void {
  reader.skip(16);
}

function isValidRenderWareBlockChain(buffer: ArrayBuffer, startOffset: number): number {
  if (startOffset < 0 || startOffset + 0xcc > buffer.byteLength) {
    return 0;
  }

  const view = new DataView(buffer);
  const block0Size = view.getUint32(startOffset, true);
  if (block0Size < 0xd0 || startOffset + 4 + block0Size > buffer.byteLength) {
    return 0;
  }

  const scrMagic = view.getUint32(startOffset + SCR_SIGNATURE_BACK_OFFSET, true);
  if (scrMagic !== RENDERWARE_SCRIPT_MAGIC) {
    return 0;
  }

  // Walk block chain to determine full payload end offset and confirm structural integrity.
  let offset = startOffset;
  let blocks = 0;
  while (offset + 4 <= buffer.byteLength && blocks < 64) {
    const blockSize = view.getUint32(offset, true);
    if (blockSize === 0) {
      break;
    }
    const nextOffset = offset + 4 + blockSize;
    if (nextOffset > buffer.byteLength) {
      break;
    }
    offset = nextOffset;
    blocks += 1;
    // GTA III classic save files contain at least 18 blocks (0..17).
    if (blocks >= 32) break;
  }

  if (blocks < 1) {
    return 0;
  }
  return offset - startOffset;
}

function scanForRenderWareSignature(buffer: ArrayBuffer): ArrayBuffer | null {
  const view = new DataView(buffer);
  const searchEnd = buffer.byteLength - 4;

  for (let i = SCR_SIGNATURE_BACK_OFFSET; i <= searchEnd; i++) {
    if (view.getUint32(i, true) === RENDERWARE_SCRIPT_MAGIC) {
      const candidateStart = i - SCR_SIGNATURE_BACK_OFFSET;
      const chainLength = isValidRenderWareBlockChain(buffer, candidateStart);
      if (chainLength >= 0xd0) {
        return buffer.slice(candidateStart, candidateStart + chainLength);
      }
    }
  }

  return null;
}

function tryWalkGvasPropertyStream(
  buffer: ArrayBuffer
): { gvasVersion: number; candidate: CandidatePayload | null } | null {
  const reader = new BinaryReader(buffer);

  const magic = reader.readUint32();
  if (magic !== GVAS_MAGIC) {
    return null;
  }

  const saveGameVersion = reader.readUint32();
  reader.readUint32(); // packageVersion
  reader.readUint16(); // engineMajor
  reader.readUint16(); // engineMinor
  reader.readUint16(); // enginePatch
  reader.readUint32(); // engineChangelist
  reader.readFString(); // engineBranch
  reader.readUint32(); // customFormatVersion

  const customFormatCount = reader.readUint32();
  if (customFormatCount > 1000) {
    return null;
  }
  reader.skip(customFormatCount * 20); // 16B GUID + 4B version

  reader.readFString(); // saveGameClassName

  let bestCandidate: CandidatePayload | null = null;
  const maxIterations = 2048;

  for (let iter = 0; iter < maxIterations; iter++) {
    if (reader.remaining < 4) {
      break;
    }

    const name = reader.readFString();
    if (name === 'None' || name === '') {
      break;
    }

    const typeName = reader.readFString();

    if (typeName === 'ArrayProperty') {
      const payloadSize = readInt64AsNumber(reader);
      const innerType = reader.readFString();
      const hasGuid = reader.readBool();
      if (hasGuid) {
        readGuidBytes(reader);
      }

      const dataStart = reader.position;
      if (payloadSize < 4 || dataStart + payloadSize > reader.length) {
        return { gvasVersion: saveGameVersion, candidate: bestCandidate };
      }

      if (innerType === 'ByteProperty') {
        const count = reader.readUint32();
        const isPreferred = PREFERRED_PAYLOAD_PROPERTY_NAMES.has(name);
        const minSize = isPreferred ? 0xd0 : MIN_EMBEDDED_PAYLOAD_BYTES;
        if (count <= payloadSize - 4 && count >= minSize) {
          const sliceStart = reader.position;
          const bytes = buffer.slice(sliceStart, sliceStart + count);

          if (
            !bestCandidate ||
            (isPreferred && !bestCandidate.isPreferred) ||
            (isPreferred === bestCandidate.isPreferred &&
              bytes.byteLength > bestCandidate.payload.byteLength)
          ) {
            bestCandidate = {
              payload: bytes,
              propertyName: name,
              isPreferred,
            };
          }
        }
      }

      reader.seek(dataStart + payloadSize);
      continue;
    }

    if (typeName === 'StructProperty') {
      const payloadSize = readInt64AsNumber(reader);
      reader.readFString(); // structType
      readGuidBytes(reader); // structGuid
      const hasGuid = reader.readBool();
      if (hasGuid) {
        readGuidBytes(reader);
      }
      if (payloadSize < 0 || reader.position + payloadSize > reader.length) {
        return { gvasVersion: saveGameVersion, candidate: bestCandidate };
      }
      reader.skip(payloadSize);
      continue;
    }

    if (typeName === 'ByteProperty' || typeName === 'EnumProperty') {
      const payloadSize = readInt64AsNumber(reader);
      reader.readFString(); // enumName
      const hasGuid = reader.readBool();
      if (hasGuid) {
        readGuidBytes(reader);
      }
      if (payloadSize < 0 || reader.position + payloadSize > reader.length) {
        return { gvasVersion: saveGameVersion, candidate: bestCandidate };
      }
      reader.skip(payloadSize);
      continue;
    }

    if (typeName === 'BoolProperty') {
      const payloadSize = readInt64AsNumber(reader);
      reader.readBool(); // value stored in tag header
      const hasGuid = reader.readBool();
      if (hasGuid) {
        readGuidBytes(reader);
      }
      if (payloadSize > 0) {
        reader.skip(payloadSize);
      }
      continue;
    }

    if (
      typeName === 'IntProperty' ||
      typeName === 'UInt32Property' ||
      typeName === 'Int64Property' ||
      typeName === 'UInt64Property' ||
      typeName === 'FloatProperty' ||
      typeName === 'DoubleProperty' ||
      typeName === 'StrProperty' ||
      typeName === 'NameProperty'
    ) {
      const payloadSize = readInt64AsNumber(reader);
      const hasGuid = reader.readBool();
      if (hasGuid) {
        readGuidBytes(reader);
      }
      if (payloadSize < 0 || reader.position + payloadSize > reader.length) {
        return { gvasVersion: saveGameVersion, candidate: bestCandidate };
      }
      reader.skip(payloadSize);
      continue;
    }

    // Unknown/custom UE4 property type: bail out so the signature scanner can take over.
    return { gvasVersion: saveGameVersion, candidate: null };
  }

  return { gvasVersion: saveGameVersion, candidate: bestCandidate };
}

export function unwrapGvasPayload(buffer: ArrayBuffer): GvasUnwrapResult {
  if (buffer.byteLength === 0) {
    throw new SaveParserError('EMPTY_FILE', 'Save file buffer is empty.');
  }
  if (!isGvasBuffer(buffer)) {
    throw new SaveParserError('INVALID_FORMAT', 'Buffer does not start with GVAS magic header.');
  }
  if (buffer.byteLength < 32) {
    throw new SaveParserError('TRUNCATED_FILE', 'GVAS header is truncated.');
  }

  let gvasVersion: number | undefined;
  try {
    const walked = tryWalkGvasPropertyStream(buffer);
    if (walked) {
      gvasVersion = walked.gvasVersion;
      if (walked.candidate) {
        return {
          payload: walked.candidate.payload,
          method: 'property-stream',
          gvasVersion,
          propertyName: walked.candidate.propertyName,
        };
      }
    }
  } catch (err) {
    if (err instanceof SaveParserError && err.code === 'TRUNCATED_FILE') {
      // Allow signature scan fallback if a partial GVAS header failed while walking custom fields.
    } else {
      throw err;
    }
  }

  const scanned = scanForRenderWareSignature(buffer);
  if (scanned) {
    return {
      payload: scanned,
      method: 'signature-scan',
      gvasVersion,
    };
  }

  throw new SaveParserError(
    'ENCRYPTED_OR_UNSUPPORTED',
    'Unable to locate embedded RenderWare save payload inside GVAS container.'
  );
}
