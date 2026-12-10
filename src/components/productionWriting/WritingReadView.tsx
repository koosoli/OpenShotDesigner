import { useLayoutEffect, useRef } from 'react';
import { WRITING_FONTS, writingBlockSize, type WritingFont, type WritingKind, type WritingBlock, type WritingBlockKind } from '../../domain/productionWriting/document';
import { paintWritingSurface } from './writingSurface';
import { PRINT_TABLE_COLORS } from '../../domain/printing/tableAppearance';

const empty: WritingBlock[] = [];

export function writingSurfaceStyle(kind: WritingKind, font: WritingFont = 'sans'): React.CSSProperties {
  const size = (blockKind: WritingBlockKind) => `${writingBlockSize({ kind: blockKind }, kind)}pt`;
  return {
    '--writing-body': size('paragraph'), '--writing-h1': size('heading'), '--writing-h2': size('subheading'),
    '--writing-table-header': PRINT_TABLE_COLORS.header, '--writing-table-stripe': PRINT_TABLE_COLORS.stripe,
    '--writing-table-line': PRINT_TABLE_COLORS.line, '--writing-table-ink': PRINT_TABLE_COLORS.ink,
    textAlign: kind === 'cover' ? 'center' : 'left', fontFamily: WRITING_FONTS[font].family,
  } as React.CSSProperties;
}

export function WritingReadView({ kind, blocks = empty }: { kind: WritingKind; blocks?: WritingBlock[] }) {
  const view = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (view.current) paintWritingSurface(view.current, blocks, kind);
  }, [blocks, kind]);
  return <div ref={view} className="production-writing-surface" style={writingSurfaceStyle(kind)} />;
}
