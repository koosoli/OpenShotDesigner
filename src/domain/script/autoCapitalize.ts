/**
 * Capitalise the first letter of a sentence while typing a screenplay line:
 * after ". ", "! " or "? " the next word starts with a capital.
 *
 * Only the edit the writer just made is touched, so older text and pasted
 * passages are never rewritten behind their back, and a full stop that is not
 * the end of a sentence (an abbreviation, an ellipsis, a decimal) is left alone.
 */
const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'prof', 'st', 'sr', 'jr', 'vs', 'etc', 'no', 'fig', 'approx', 'inc', 'ltd', 'co',
  'e.g', 'i.e', 'z.b', 'd.h', 'u.a', 'bzw', 'usw', 'ca', 'nr', 'hr', 'fr',
]);

const MAX_TYPED_GROWTH = 3;

export function capitalizeAfterSentence(previous: string, next: string): string {
  if (next.length <= previous.length || next.length - previous.length > MAX_TYPED_GROWTH) return next;
  let edit = 0;
  while (edit < previous.length && previous[edit] === next[edit]) edit += 1;
  const pattern = /([.!?])(\s+)(\p{Ll})/gu;
  let result = next;
  for (const match of next.matchAll(pattern)) {
    const letterIndex = match.index! + match[1].length + match[2].length;
    if (letterIndex < edit) continue;
    if (match[1] === '.') {
      const before = next.slice(0, match.index!);
      if (before.endsWith('.')) continue; // ellipsis keeps its lower-case continuation
      const word = /([\p{L}.]+)$/u.exec(before)?.[1]?.toLowerCase();
      if (!word || ABBREVIATIONS.has(word) || (word.length === 1)) continue; // "Mr. smith", initials, bare numbers
    }
    result = result.slice(0, letterIndex) + match[3].toLocaleUpperCase() + result.slice(letterIndex + 1);
  }
  return result;
}
