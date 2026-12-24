import type { ScriptLine, ScriptMark, Shot } from '../../types';

/**
 * The screenplay text a shot covers, for showing next to the shot.
 *
 * Derived from the linings (never stored), so it follows edits to the script.
 * A shot with no lining falls back to its linked line. Several linings are
 * joined with an ellipsis; a shot linked to nothing yields an empty string.
 */
export function shotScriptExcerpt(
  shot: Pick<Shot, 'id' | 'scriptLineId'>,
  marks: readonly ScriptMark[],
  lines: readonly ScriptLine[],
): string {
  const indexById = new Map(lines.map((line, index) => [line.id, index]));
  const passages: string[] = [];
  for (const mark of marks) {
    if (mark.shotId !== shot.id) continue;
    const start = indexById.get(mark.startLineId);
    const end = indexById.get(mark.endLineId);
    if (start === undefined || end === undefined) continue;
    const text = lines
      .slice(start, end + 1)
      .map((line, offset, covered) => line.text.slice(
        offset === 0 ? mark.startOffset ?? 0 : 0,
        offset === covered.length - 1 ? mark.endOffset ?? line.text.length : line.text.length,
      ).trim())
      .filter(Boolean)
      .join(' ');
    if (text) passages.push(text);
  }
  if (passages.length) return passages.join(' … ');
  const linked = shot.scriptLineId ? indexById.get(shot.scriptLineId) : undefined;
  return linked === undefined ? '' : lines[linked].text.trim();
}
