import type { ScriptLine, ScriptMark, Shot } from '../../types';

/**
 * Shots in the order the screenplay reaches them: by the first lined passage,
 * else the linked line. Shots tied to no line keep their order at the end.
 */
export function sortByScriptOrder<T extends Pick<Shot, 'id' | 'scriptLineId'>>(
  shots: readonly T[],
  marks: readonly ScriptMark[],
  lines: readonly Pick<ScriptLine, 'id'>[],
): T[] {
  const lineIndex = new Map(lines.map((line, index) => [line.id, index]));
  const position = (shot: T): [number, number] => {
    let best: [number, number] = [Number.MAX_SAFE_INTEGER, 0];
    for (const mark of marks) {
      const line = mark.shotId === shot.id ? lineIndex.get(mark.startLineId) : undefined;
      const offset = mark.startOffset ?? 0;
      if (line !== undefined && (line < best[0] || (line === best[0] && offset < best[1]))) best = [line, offset];
    }
    if (best[0] !== Number.MAX_SAFE_INTEGER) return best;
    return [lineIndex.get(shot.scriptLineId ?? '') ?? Number.MAX_SAFE_INTEGER, 0];
  };
  return shots
    .map((shot) => ({ shot, at: position(shot) }))
    .sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1])
    .map((entry) => entry.shot);
}
