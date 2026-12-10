import type { WritingBlockKind } from './document';

export type CoverStyle = 'classic' | 'pitch' | 'crew' | 'photo';

type CoverTone = 'accent' | 'tint' | 'rule';

/** Rectangles in fractions of the A4 page, measured from its top left. */
type CoverRectangle = readonly [x: number, y: number, width: number, height: number, tone: CoverTone];

export interface CoverPresentation {
  paper: string;
  ink: string;
  accent: string;
  tint: string;
  rule: string;
  start: number;
  left: number;
  right: number;
  headingSize: number;
  subheadingSize: number;
  bodySize: number;
  decoration: readonly CoverRectangle[];
}

export const COVER_PRESENTATIONS: Record<CoverStyle, CoverPresentation> = {
  classic: {
    paper: '#F8F3E9', ink: '#252822', accent: '#72563B', tint: '#F1E7D7', rule: '#BCA385',
    start: .265, left: .131, right: .131, headingSize: 45, subheadingSize: 12, bodySize: 13,
    decoration: [
      [.055, .039, .890, .0011, 'rule'], [.055, .039, .0014, .908, 'rule'],
      [.9436, .039, .0014, .908, 'rule'], [.055, .946, .89, .0011, 'rule'],
      [.399, .225, .202, .0014, 'accent'], [.413, .872, .174, .0011, 'rule'],
    ],
  },
  pitch: {
    paper: '#FFFCF6', ink: '#261D19', accent: '#873A2D', tint: '#F0D8CB', rule: '#B88975',
    start: .242, left: .149, right: .133, headingSize: 56, subheadingSize: 13, bodySize: 15,
    decoration: [
      [0, 0, .057, 1, 'tint'], [0, 0, .016, 1, 'accent'],
      [.149, .190, .718, .0011, 'rule'], [.149, .190, .102, .004, 'accent'],
      [.149, .872, .718, .0011, 'rule'], [.764, .887, .103, .009, 'tint'],
    ],
  },
  crew: {
    paper: '#F8FAFC', ink: '#112136', accent: '#1C3C60', tint: '#DDE8F3', rule: '#A8BCCF',
    start: .167, left: .097, right: .097, headingSize: 44, subheadingSize: 12, bodySize: 13,
    decoration: [
      [0, 0, 1, .021, 'accent'], [.097, .131, .806, .0011, 'rule'],
      [.097, .131, .175, .004, 'accent'], [.097, .874, .806, .0011, 'rule'],
      [.097, .886, .806, .043, 'tint'],
    ],
  },
  photo: {
    paper: '#F6F4EF', ink: '#191C21', accent: '#4C515B', tint: '#353B43', rule: '#B9B8B3',
    start: .741, left: .066, right: .066, headingSize: 44, subheadingSize: 12, bodySize: 13,
    decoration: [],
  },
};

export const isCoverStyle = (value: unknown): value is CoverStyle =>
  typeof value === 'string' && Object.hasOwn(COVER_PRESENTATIONS, value);

export function coverTextMetrics(presentation: CoverPresentation, kind: WritingBlockKind) {
  if (kind === 'heading') return { size: presentation.headingSize, lineHeight: 1.08, spaceAfter: 23 };
  if (kind === 'subheading') return { size: presentation.subheadingSize, lineHeight: 1.25, spaceAfter: 19 };
  return { size: presentation.bodySize, lineHeight: 1.4, spaceAfter: 5 };
}
