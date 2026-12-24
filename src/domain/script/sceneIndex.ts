/** The scene list the script's navigator shows. */
import type { ScriptLine, ScriptMark } from '../../types';
import { stripColorKey, type StripColorKey } from '../scheduling/stripboardPrint';
import { parseSceneHeading } from './logic';

export interface SceneIndexEntry {
  /** The heading line's id. */
  id: string;
  number: string;
  heading: string;
  page: string;
  /** Distinct shots lined anywhere in the scene. */
  shotCount: number;
  omitted: boolean;
  /** Stripboard code: INT/EXT by day/night. */
  colorKey: StripColorKey;
}

export function buildSceneIndex(
  lines: readonly ScriptLine[],
  marks: readonly Pick<ScriptMark, 'shotId' | 'startLineId' | 'endLineId'>[],
  pageByLine: ReadonlyMap<string, string>,
): SceneIndexEntry[] {
  const entries: SceneIndexEntry[] = [];
  const sceneAt = new Map<string, number>();
  for (const line of lines) {
    if (line.type === 'scene') {
      const parsed = parseSceneHeading(line.text || '');
      entries.push({
        id: line.id,
        number: line.sceneNumber || String(entries.length + 1),
        heading: line.text,
        page: pageByLine.get(line.id) ?? '1',
        shotCount: 0,
        omitted: line.omitted === true,
        colorKey: stripColorKey({ id: line.id, kind: 'scene', scriptSceneId: line.id }, `${parsed.intExt ?? ''} ${parsed.timeOfDay ?? ''}`),
      });
    }
    sceneAt.set(line.id, entries.length - 1);
  }
  const shots = entries.map(() => new Set<string>());
  for (const mark of marks) {
    const a = sceneAt.get(mark.startLineId);
    const b = sceneAt.get(mark.endLineId);
    if (a === undefined || b === undefined) continue;
    for (let i = Math.max(0, Math.min(a, b)); i <= Math.max(a, b); i += 1) shots[i].add(mark.shotId);
  }
  return entries.map((entry, i) => ({ ...entry, shotCount: shots[i].size }));
}

/** Every typed word must appear in the number, the heading or the page ("p12"). */
export function filterScenes(entries: readonly SceneIndexEntry[], query: string): SceneIndexEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...entries];
  // A lone scene number finds that scene first.
  const matches = entries.filter((entry) => {
    const text = `${entry.number} ${entry.heading} p${entry.page}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const exact = words.join(' ');
  return matches.sort((a, b) => Number(b.number.toLowerCase() === exact) - Number(a.number.toLowerCase() === exact));
}
