import { StandardFonts, type PDFDocument } from 'pdf-lib';
import type { WritingFont } from '../../domain/productionWriting/document';
import { embedScriptFonts } from './scriptFonts';
import { isWinAnsiPrintable, sanitizePdfText } from './text';

const families = {
  sans: [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique, StandardFonts.HelveticaBoldOblique],
  serif: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic, StandardFonts.TimesRomanBoldItalic],
  mono: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique],
};

export async function embedWritingFonts(doc: PDFDocument, family: WritingFont, texts: string[]) {
  const [regular, bold, italic, boldItalic] = await Promise.all(families[family].map((face) => doc.embedFont(face)));
  const standard = { regular, bold, italic, boldItalic, clean: sanitizePdfText };
  const usesUnicode = (text: string) => [...text].some((char) => !['\n', '\r', '\t'].includes(char) && !isWinAnsiPrintable(char));
  const fallbackTexts = texts.filter(usesUnicode);
  const fallback = fallbackTexts.length ? await embedScriptFonts(doc, [...fallbackTexts, '•0123456789.']) : undefined;
  return (text: string) => fallback && usesUnicode(text) ? fallback : standard;
}
