import { MIN_PAGE_SCALE } from './pagePlacement';
import type { PrintSourcePage } from './pageArrangement';

export const CONTENTS_SECTION = 'contents';
export type PageOrientation = 'portrait' | 'landscape';

export interface PrintPageLayoutOverride {
  orientation?: PageOrientation;
  scale?: number;
}

export type PageLayouts = Record<string, Record<string, PrintPageLayoutOverride>>;

export function updatePrintPageLayout(layouts: PageLayouts | undefined, section: string, page: number, layout: PrintPageLayoutOverride): PageLayouts {
  const next = { ...layouts };
  const pages = { ...next[section] };
  if (layout.orientation || layout.scale !== undefined) pages[page] = layout;
  else delete pages[page];
  if (Object.keys(pages).length > 0) next[section] = pages;
  else delete next[section];
  return next;
}

export interface PacketPage {
  section: string;
  sectionPage: number;
  title: string;
  folio?: number;
  source?: PrintSourcePage;
}

export function paperLayout(width: number, height: number, rotation: number, override: PrintPageLayoutOverride) {
  const sideways = Math.abs(rotation % 180) === 90;
  const landscape = sideways ? height > width : width > height;
  const swap = override.orientation !== undefined && width !== height && landscape !== (override.orientation === 'landscape');
  const paperWidth = swap ? height : width;
  const paperHeight = swap ? width : height;
  const scale = Math.min(paperWidth / width, paperHeight / height) * (override.scale ?? 1);
  return { paperWidth, paperHeight, scale, swap };
}

export const validPrintPageOverride = (value: unknown): value is PrintPageLayoutOverride => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const { orientation, scale } = value as Record<string, unknown>;
  return (orientation === undefined || orientation === 'portrait' || orientation === 'landscape') &&
    (scale === undefined || (typeof scale === 'number' && scale >= MIN_PAGE_SCALE && scale <= 1));
};
