import { SaveParserError } from './types';

/**
 * Bounds-checked little-endian binary reader backed by DataView.
 * Throws SaveParserError('TRUNCATED_FILE', ...) on any out-of-range read or seek.
 */
export class BinaryReader {
  private readonly view: DataView;
  private readonly sourceBuffer: ArrayBuffer;
  private offset: number;

  constructor(buffer: ArrayBuffer, byteOffset = 0, byteLength?: number) {
    const length = byteLength ?? buffer.byteLength - byteOffset;
    if (byteOffset < 0 || length < 0 || byteOffset + length > buffer.byteLength) {
      throw new SaveParserError(
        'TRUNCATED_FILE',
        `Invalid BinaryReader slice: offset=${byteOffset}, length=${length}, buffer=${buffer.byteLength}`
      );
    }
    this.sourceBuffer = buffer;
    this.view = new DataView(buffer, byteOffset, length);
    this.offset = 0;
  }

  get position(): number {
    return this.offset;
  }

  get length(): number {
    return this.view.byteLength;
  }

  get remaining(): number {
    return this.view.byteLength - this.offset;
  }

  get buffer(): ArrayBuffer {
    return this.sourceBuffer;
  }

  seek(position: number): void {
    if (!Number.isInteger(position) || position < 0 || position > this.view.byteLength) {
      throw new SaveParserError(
        'TRUNCATED_FILE',
        `Seek out of bounds: position=${position}, length=${this.view.byteLength}`
      );
    }
    this.offset = position;
  }

  skip(count: number): void {
    this.seek(this.offset + count);
  }

  readUint8(): number {
    this.ensureAvailable(1);
    const value = this.view.getUint8(this.offset);
    this.offset += 1;
    return value;
  }

  readBool(): boolean {
    return this.readUint8() !== 0;
  }

  readInt16(): number {
    this.ensureAvailable(2);
    const value = this.view.getInt16(this.offset, true);
    this.offset += 2;
    return value;
  }

  readUint16(): number {
    this.ensureAvailable(2);
    const value = this.view.getUint16(this.offset, true);
    this.offset += 2;
    return value;
  }

  readInt32(): number {
    this.ensureAvailable(4);
    const value = this.view.getInt32(this.offset, true);
    this.offset += 4;
    return value;
  }

  readUint32(): number {
    this.ensureAvailable(4);
    const value = this.view.getUint32(this.offset, true);
    this.offset += 4;
    return value;
  }

  readFloat32(): number {
    this.ensureAvailable(4);
    const value = this.view.getFloat32(this.offset, true);
    this.offset += 4;
    return value;
  }

  readBytes(count: number): Uint8Array {
    if (!Number.isInteger(count) || count < 0) {
      throw new SaveParserError('TRUNCATED_FILE', `Invalid byte read count: ${count}`);
    }
    this.ensureAvailable(count);
    const start = this.view.byteOffset + this.offset;
    const slice = new Uint8Array(this.sourceBuffer.slice(start, start + count));
    this.offset += count;
    return slice;
  }

  readAscii(byteLength: number): string {
    const bytes = this.readBytes(byteLength);
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      const byte = bytes[i];
      if (byte === undefined || byte === 0) break;
      out += String.fromCharCode(byte);
    }
    return out;
  }

  readUtf16String(byteLength: number): string {
    if (!Number.isInteger(byteLength) || byteLength < 0 || byteLength % 2 !== 0) {
      throw new SaveParserError(
        'TRUNCATED_FILE',
        `Invalid UTF-16 byte length: ${byteLength}`
      );
    }
    this.ensureAvailable(byteLength);
    const charCount = byteLength / 2;
    let out = '';
    for (let i = 0; i < charCount; i++) {
      const code = this.view.getUint16(this.offset + i * 2, true);
      if (code === 0) break;
      out += String.fromCharCode(code);
    }
    this.offset += byteLength;
    return out;
  }

  /**
   * Reads an Unreal Engine FString:
   * - length === 0 -> empty string
   * - length > 0   -> length ASCII/UTF-8 bytes (includes trailing null byte)
   * - length < 0   -> (-length) UTF-16LE code units (includes trailing null unit)
   */
  readFString(): string {
    const len = this.readInt32();
    if (len === 0) return '';

    if (len > 0) {
      if (len > this.remaining) {
        throw new SaveParserError(
          'TRUNCATED_FILE',
          `FString length ${len} exceeds remaining ${this.remaining} bytes`
        );
      }
      return this.readAscii(len);
    }

    const utf16Chars = -len;
    const byteLength = utf16Chars * 2;
    if (byteLength > this.remaining) {
      throw new SaveParserError(
        'TRUNCATED_FILE',
        `UTF-16 FString byte length ${byteLength} exceeds remaining ${this.remaining} bytes`
      );
    }
    return this.readUtf16String(byteLength);
  }

  private ensureAvailable(bytes: number): void {
    if (this.offset + bytes > this.view.byteLength) {
      throw new SaveParserError(
        'TRUNCATED_FILE',
        `Attempted to read ${bytes} bytes at offset ${this.offset} of ${this.view.byteLength}`
      );
    }
  }
}
