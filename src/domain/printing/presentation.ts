export interface PageNumberFormat {
  showPageNumbers?: boolean;
  startPage?: number;
}

export interface FolderPresentation extends PageNumberFormat {
  title?: string;
  contents?: boolean;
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

export const isFolderPresentation = (value: unknown): value is FolderPresentation =>
  isRecord(value) && validPageFormat(value) && optionalBoolean(value.contents);

export const isBlueprintPresentation = (value: unknown): value is BlueprintPresentation => isRecord(value) &&
  validPageFormat(value) && optionalBoolean(value.showTitle) &&
  (value.orientation === undefined || value.orientation === 'portrait' || value.orientation === 'landscape') &&
  (value.paper === undefined || value.paper === 'A4' || value.paper === 'A3' || value.paper === 'Letter') &&
  (value.fit === undefined || value.fit === 'standard' || value.fit === 'full');
