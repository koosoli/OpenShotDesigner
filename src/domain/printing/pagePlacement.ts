export interface PagePlacement {
  /** Fraction of the original sheet width and height occupied by the document. */
  scale: number;
  /** Fractions of the sheet measured from its top-left corner. */
  x: number;
  y: number;
}

export const FULL_PAGE: PagePlacement = { scale: 1, x: 0, y: 0 };
export const MIN_PAGE_SCALE = 0.35;

const limit = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function fitPagePlacement({ x, y, scale }: PagePlacement): PagePlacement {
  const size = limit(Number.isFinite(scale) ? scale : 1, MIN_PAGE_SCALE, 1);
  return {
    scale: size,
    x: limit(Number.isFinite(x) ? x : 0, 0, 1 - size),
    y: limit(Number.isFinite(y) ? y : 0, 0, 1 - size),
  };
}

export function printPageOffset(placement: PagePlacement, width: number, height: number) {
  const { x, y, scale } = fitPagePlacement(placement);
  return { scale, x: x * width, y: (1 - y - scale) * height };
}

/** The drop slot is an insertion index in the list as it appeared before the drag. */
export function insertPrintSection<T>(sections: readonly T[], section: T, slot: number): T[] {
  const from = sections.indexOf(section);
  const target = Math.max(0, Math.min(sections.length, slot));
  const next = sections.filter((item) => item !== section);
  next.splice(from >= 0 && from < target ? target - 1 : target, 0, section);
  return next;
}
