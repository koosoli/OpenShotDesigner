export interface PageNumberFormat {
  showPageNumbers?: boolean;
  startPage?: number;
}

/** Text, watermark and logo stamped onto printed pages of the folder. */
export interface PageStamp {
  /** Centered footer line, e.g. "Confidential - Acme Films". */
  footerText?: string;
  /** Large diagonal pale text across the page, e.g. "DRAFT". */
  watermarkText?: string;
  /** Production logo in the top-right corner. */
  logo?: boolean;
  /** Stamp every page (default) or only the first page of the folder. */
  pages?: 'all' | 'first';
}

export const MAX_STAMP_TEXT_LENGTH = 120;

export interface FolderPresentation extends PageNumberFormat {
  title?: string;
  contents?: boolean;
  stamp?: PageStamp;
}

export interface BlueprintPresentation extends PageNumberFormat {
  orientation?: 'portrait' | 'landscape';
  paper?: 'A4' | 'A3' | 'Letter';
  fit?: 'standard' | 'full';
  showTitle?: boolean;
  title?: string;
}

export const MAX_PRINT_TITLE_LENGTH = 120;
export const MAX_START_PAGE = 9999;

export const startPrintPage = (value: number | undefined) =>
  Number.isSafeInteger(value) ? Math.min(MAX_START_PAGE, Math.max(1, value ?? 1)) : 1;

export function printPageLabel(index: number, total: number, offset = 1): string {
  const start = startPrintPage(offset);
  const number = start + index;
  return start === 1 ? `Page ${number} of ${total}` : `Page ${number}`;
}

export function indexStartPages(counts: readonly number[], contentsPages: number, insertionIndex: number, offset = 1) {
  let page = startPrintPage(offset);
  return counts.map((count, index) => {
    if (index === insertionIndex) page += contentsPages;
    const start = page;
    page += count;
    return start;
  });
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const optionalBoolean = (value: unknown) => value === undefined || typeof value === 'boolean';

function validPageFormat(value: Record<string, unknown>): boolean {
  const { title, showPageNumbers, startPage } = value;
  return (title === undefined || (typeof title === 'string' && title.length <= MAX_PRINT_TITLE_LENGTH)) &&
    optionalBoolean(showPageNumbers) && (startPage === undefined ||
      (typeof startPage === 'number' && startPrintPage(startPage) === startPage));
}

const optionalStampText = (value: unknown) =>
  value === undefined || (typeof value === 'string' && value.length <= MAX_STAMP_TEXT_LENGTH);

export const isPageStamp = (value: unknown): value is PageStamp => isRecord(value) &&
  optionalStampText(value.footerText) && optionalStampText(value.watermarkText) && optionalBoolean(value.logo) &&
  (value.pages === undefined || value.pages === 'all' || value.pages === 'first');

export const isFolderPresentation = (value: unknown): value is FolderPresentation =>
  isRecord(value) && validPageFormat(value) && optionalBoolean(value.contents) &&
  (value.stamp === undefined || isPageStamp(value.stamp));

export const isBlueprintPresentation = (value: unknown): value is BlueprintPresentation => isRecord(value) &&
  validPageFormat(value) && optionalBoolean(value.showTitle) &&
  (value.orientation === undefined || value.orientation === 'portrait' || value.orientation === 'landscape') &&
  (value.paper === undefined || value.paper === 'A4' || value.paper === 'A3' || value.paper === 'Letter') &&
  (value.fit === undefined || value.fit === 'standard' || value.fit === 'full');
