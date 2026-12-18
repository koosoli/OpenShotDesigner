import { describe, expect, it } from 'vitest';
import { decodeImportedText } from '../decodeText';

describe('decodeImportedText', () => {
  it('reads UTF-8', () => expect(decodeImportedText(new TextEncoder().encode('Geräusch'))).toBe('Geräusch'));
  it('falls back to Windows-1252 instead of producing U+FFFD', () =>
    expect(decodeImportedText(Uint8Array.from([0x47, 0x65, 0x72, 0xe4, 0x75, 0x73, 0x63, 0x68]))).toBe('Geräusch'));
  it('reads UTF-16 with a byte-order mark', () =>
    expect(decodeImportedText(Uint8Array.from([0xff, 0xfe, 0xe4, 0x00]))).toBe('ä'));
});
