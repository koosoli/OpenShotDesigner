import type { CoverStyle } from './coverPresentation';
import type { PhotoCover } from './photoCover';

export type WritingKind = 'cover' | 'intent' | 'synopsis' | 'treatment' | 'notes';
export type WritingAlignment = 'left' | 'center' | 'right';
export type WritingBlockKind = 'paragraph' | 'heading' | 'subheading' | 'bullet' | 'numbered';
export type WritingFont = 'sans' | 'serif' | 'mono';

export const WRITING_FONTS: Record<WritingFont, { name: string; family: string }> = {
  sans: { name: 'Sans serif', family: 'Arial, Helvetica, sans-serif' },
  serif: { name: 'Serif', family: '"Times New Roman", Times, serif' },
  mono: { name: 'Monospace', family: '"Courier New", Courier, monospace' },
};

export const isWritingFont = (value: unknown): value is WritingFont =>
  typeof value === 'string' && Object.hasOwn(WRITING_FONTS, value);

export interface WritingFonts {
  cover?: WritingFont;
  intent?: WritingFont;
  synopsis?: WritingFont;
  treatment?: WritingFont;
  notes?: WritingFont;
}

export interface WritingRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

export interface WritingTextBlock {
  kind: WritingBlockKind;
  align?: WritingAlignment;
  runs: WritingRun[];
}

export interface WritingImageBlock {
  kind: 'image';
  id: string;
  assetId?: string;
  alt: string;
  width: number;
  align?: WritingAlignment;
}

export interface WritingTableBlock {
  kind: 'table';
  id: string;
  rows: string[][];
  width: number;
  align?: WritingAlignment;
}

export type WritingBlock = WritingTextBlock | WritingImageBlock | WritingTableBlock;

export const isWritingText = (block: WritingBlock): block is WritingTextBlock =>
  block.kind !== 'image' && block.kind !== 'table';

export const MIN_WRITING_BLOCK_WIDTH = 0.2;
export const fitWritingBlockWidth = (width: number) => Math.max(MIN_WRITING_BLOCK_WIDTH, Math.min(1, width));

/** Embedded document values, keyed by their role in the production dossier. */
export interface ProductionDocuments {
  cover?: WritingBlock[];
  coverStyle?: CoverStyle;
  photoCover?: PhotoCover;
  intent?: WritingBlock[];
  synopsis?: WritingBlock[];
  treatment?: WritingBlock[];
  notes?: WritingBlock[];
  fonts?: WritingFonts;
}

export const WRITING_TITLES: Record<WritingKind, string> = {
  cover: 'Production cover',
  intent: 'Note of intent',
  synopsis: 'Synopsis',
  treatment: 'Treatment',
  notes: 'Production notes',
};

export const WRITING_PRINT_SECTIONS = {
  productioncover: 'cover', synopsis: 'synopsis', treatment: 'treatment',
  noteofintent: 'intent', productionnotes: 'notes',
} as const;

export function plainWritingBlocks(text: string, kind: WritingKind): WritingBlock[] {
  return text.replace(/\r\n?/g, '\n').split('\n').map((line) => ({
    kind: 'paragraph',
    ...(kind === 'cover' ? { align: 'center' } : {}),
    runs: line ? [{ text: line }] : [],
  }));
}

export const writingAlignment = (block: WritingBlock, kind: WritingKind): WritingAlignment =>
  block.align ?? (kind === 'cover' ? 'center' : 'left');

export function writingBlockSize(block: Pick<WritingTextBlock, 'kind'>, kind: WritingKind): number {
  if (block.kind === 'heading') return kind === 'cover' ? 32 : 23;
  if (block.kind === 'subheading') return 16;
  return kind === 'cover' ? 16 : 11;
}
