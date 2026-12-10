import { insertPrintSection } from './pagePlacement';

/** A page's origin, independent of its position in the assembled PDF. */
export interface PrintSourcePage {
  section: string;
  page: number;
  dayId?: string;
}

export interface PacketPageArrangement {
  order?: PrintSourcePage[];
  removed?: PrintSourcePage[];
}

export type ChangePacketPages = (current?: PacketPageArrangement) => PacketPageArrangement | undefined;

export const sourcePageKey = ({ section, dayId, page }: PrintSourcePage) => JSON.stringify([section, dayId ?? null, page]);

export function arrangePrintPages<T extends { source: PrintSourcePage }>(
  candidates: readonly T[], arrangement?: PacketPageArrangement,
): { visible: T[]; removed: T[] } {
  const removed = new Set(arrangement?.removed?.map(sourcePageKey));
  const byKey = new Map(candidates.map((page) => [sourcePageKey(page.source), page]));
  const saved = arrangement?.order?.map(sourcePageKey).filter((key) => byKey.has(key)) ?? [];
  const known = new Set(saved);
  const leading = new Map<string, T[]>();
  const tail: T[] = [];
  let next: string | undefined;
  // Pages added later enter before their next neighbour in source order.
  for (let index = candidates.length - 1; index >= 0; index -= 1) {
    const page = candidates[index];
    const key = sourcePageKey(page.source);
    if (known.has(key)) {
      next = key;
    } else if (next === undefined) {
      tail.push(page);
    } else {
      const gap = leading.get(next) ?? [];
      gap.push(page);
      leading.set(next, gap);
    }
  }
  const ordered = [...saved.flatMap((key) => [...(leading.get(key)?.reverse() ?? []), byKey.get(key)!]), ...tail.reverse()];
  return {
    visible: ordered.filter((page) => !removed.has(sourcePageKey(page.source))),
    removed: ordered.filter((page) => removed.has(sourcePageKey(page.source))),
  };
}

export function movePacketPage(arrangement: PacketPageArrangement | undefined, pages: PrintSourcePage[], source: PrintSourcePage, slot: number) {
  const keys = pages.map(sourcePageKey);
  const key = sourcePageKey(source);
  if (!keys.includes(key)) return arrangement;
  const reordered = insertPrintSection(keys, key, slot);
  if (reordered.every((item, index) => item === keys[index])) return arrangement;
  const byKey = new Map(pages.map((page) => [sourcePageKey(page), page]));
  const next = reordered.map((id) => byKey.get(id)!);
  // Leave places for removed or temporarily unavailable pages in the saved order.
  let index = 0;
  const order = (arrangement?.order ?? []).flatMap((page) => {
    if (!byKey.has(sourcePageKey(page))) return [page];
    const replacement = next[index++];
    return replacement ? [replacement] : [];
  });
  return { ...arrangement, order: [...order, ...next.slice(index)] };
}

export function setPacketPageRemoved(arrangement: PacketPageArrangement | undefined, source: PrintSourcePage, remove: boolean) {
  const key = sourcePageKey(source);
  const remaining = (arrangement?.removed ?? []).filter((page) => sourcePageKey(page) !== key);
  return { ...arrangement, removed: remove ? [...remaining, source] : remaining };
}

/** Moving a whole section brings its pages along, in their current relative order. */
export function moveArrangedSection(arrangement: PacketPageArrangement | undefined, section: string, sections: readonly string[]) {
  const pages = arrangement?.order;
  if (!pages) return arrangement;
  const moving = pages.filter((page) => page.section === section);
  if (!moving.length) return arrangement;
  const kept = pages.filter((page) => page.section !== section);
  const following = new Set(sections.slice(sections.indexOf(section) + 1));
  const position = kept.findIndex((page) => following.has(page.section));
  if (position === -1) return { ...arrangement, order: [...kept, ...moving] };
  return { ...arrangement, order: [...kept.slice(0, position), ...moving, ...kept.slice(position)] };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

export function isPacketPageArrangement(value: unknown, known: (section: unknown) => section is string): value is PacketPageArrangement {
  if (!isRecord(value)) return false;
  const valid = (list: unknown) => {
    if (list === undefined) return true;
    if (!Array.isArray(list)) return false;
    const keys = new Set<string>();
    return list.every((page: unknown) => {
      if (!isRecord(page) || !known(page.section) || typeof page.page !== 'number' ||
        !Number.isSafeInteger(page.page) || page.page < 1 ||
        (page.dayId !== undefined && (page.section !== 'callsheets' || typeof page.dayId !== 'string' || !page.dayId))) return false;
      const key = sourcePageKey({ section: page.section, page: page.page, dayId: typeof page.dayId === 'string' ? page.dayId : undefined });
      if (keys.has(key)) return false;
      keys.add(key);
      return true;
    });
  };
  return valid(value.order) && valid(value.removed);
}
