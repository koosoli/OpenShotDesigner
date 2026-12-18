import { StandardFonts } from 'pdf-lib';
import type { PDFDocument, PDFFont } from 'pdf-lib';
import { isWinAnsiPrintable, sanitizePdfText } from './text';

export interface ScriptFonts {
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
  boldItalic: PDFFont;
  clean: (text: string) => string;
}
const files = ['CourierBadi-Regular.ttf', 'CourierBadi-Bold.ttf', 'CourierBadi-Italic.ttf', 'CourierBadi-BoldItalic.ttf'] as const;
const fontRequests = new Map<string, Promise<Uint8Array>>();
// eslint-disable-next-line no-control-regex -- Explicitly remove control and bidi formatting characters from printable text.
const normalize = (text: string) => text.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '');

async function fontBytes(file: string): Promise<Uint8Array> {
  const url = `${import.meta.env.BASE_URL}fonts/courier-badi/${file}`;
  let request = fontRequests.get(url);
  if (!request) {
    request = fetch(url, { credentials: 'omit', redirect: 'error' }).then(async (response) => {
      if (!response.ok) throw new Error('The bundled screenplay font could not be loaded. Open the screenplay once while online, then retry the export.');
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.byteLength < 1000 || bytes.byteLength > 2 * 1024 * 1024) throw new Error('Invalid bundled screenplay font.');
      return bytes;
    }).catch((error: unknown) => { fontRequests.delete(url); throw error; });
    fontRequests.set(url, request);
  }
  return request;
}

const LOOK_ALIKES: Record<string, string> = {
  '\u22EF': '...', '\u22EE': ':', '\u22F0': '...', '\u22F1': '...', '\u2026': '...', '\u2025': '..',
  '\u2010': '-', '\u2011': '-', '\u2012': '-', '\u2015': '-', '\u2212': '-', '\u2043': '-',
  '\u2018': "'", '\u2019': "'", '\u201A': ',', '\u201B': "'", '\u201C': '"', '\u201D': '"', '\u201E': '"',
  '\u2022': '*', '\u2023': '>', '\u25CF': '*', '\u00A0': ' ', '\u2192': '->', '\u2190': '<-',
};

function substituteGlyph(char: string, supported: ReadonlySet<number>): string {
  const mapped = LOOK_ALIKES[char];
  if (mapped && [...mapped].every((c) => supported.has(c.codePointAt(0)!))) return mapped;
  const decomposed = char.normalize('NFKD').replace(/[\u0300-\u036F]/g, '');
  if (decomposed && decomposed !== char && [...decomposed].every((c) => supported.has(c.codePointAt(0)!))) return decomposed;
  return '?';
}

/** A stale or offline chunk makes the first dynamic import fail; retry once before reporting. */
async function importFontkit() {
  try { return await import('@pdf-lib/fontkit'); }
  catch {
    await new Promise((resolve) => setTimeout(resolve, 400));
    try { return await import('@pdf-lib/fontkit'); }
    catch { throw new Error('The PDF font module could not be loaded (the app may have been updated). Reload the page and export again.'); }
  }
}

/** Fontkit and TTF files load on Unicode export, not in the application entry bundle. */
export async function embedScriptFonts(doc: PDFDocument, texts: readonly string[]): Promise<ScriptFonts> {
  const unicode = texts.some((text) => [...normalize(text)].some((c) => c !== '\n' && !isWinAnsiPrintable(c)));
  let fonts: PDFFont[];
  if (unicode) {
    const [fontkit, bytes] = await Promise.all([importFontkit(), Promise.all(files.map(fontBytes))]);
    doc.registerFontkit(fontkit.default);
    fonts = await Promise.all(bytes.map((data) => doc.embedFont(data, { subset: true })));
  } else {
    fonts = await Promise.all([StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique].map((name) => doc.embedFont(name)));
  }
  const [regular, bold, italic, boldItalic] = fonts;
  const supported = unicode ? new Set(regular.getCharacterSet()) : null;
  const clean = (text: string) => {
    if (!supported) return sanitizePdfText(text);
    // U+FFFD marks text a previous import already damaged. Any other glyph the
    // font lacks is swapped for a close look-alike, else a visible '?', so one
    // exotic character never costs the whole screenplay its export.
    const value = [...normalize(text).replace(/\uFFFD/g, '?')].map((c) => {
      if (c === '\n' || supported.has(c.codePointAt(0)!)) return c;
      return substituteGlyph(c, supported);
    }).join('');
    return value;
  };
  texts.forEach(clean);
  return { regular, bold, italic, boldItalic, clean };
}
