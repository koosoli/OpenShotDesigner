/**
 * Decode imported text. Files from other apps are often Windows-1252 or
 * Latin-1; reading them as UTF-8 silently turns every umlaut into U+FFFD,
 * which later cannot be printed. Strict UTF-8 first, then Windows-1252.
 */
export function decodeImportedText(bytes: Uint8Array): string {
  const utf16 = bytes.length >= 2 && ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff));
  if (utf16) return new TextDecoder(bytes[0] === 0xff ? 'utf-16le' : 'utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
