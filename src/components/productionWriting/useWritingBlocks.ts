import { useRef, useState, type RefObject, type PointerEvent, type KeyboardEvent } from 'react';
import { createId } from '../../domain/ids';
import type { WritingAlignment, WritingBlock, WritingKind, WritingTableBlock } from '../../domain/productionWriting/document';
import { storeImageAsset } from '../../utils/assetImages';
import { makeEmbeddedBlock, readEmbeddedBlock, setEmbeddedBlockAlignment, setEmbeddedBlockWidth } from './writingBlocks';
import { makeTextBlock } from './writingSurface';
import { useLanguage } from '../../i18n/LanguageContext';

const figureOf = (node: EventTarget | Node | null) =>
  (node instanceof Element ? node : node instanceof Node ? node.parentElement : null)?.closest<HTMLElement>('[data-document-block-id]') ?? null;

export function useWritingBlocks(surface: RefObject<HTMLDivElement | null>, selection: RefObject<Range | null>, kind: WritingKind, changed: () => void) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<{ id: string; kind: 'image' | 'table' } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const resize = useRef<{ figure: HTMLElement; x: number; width: number; direction: number } | null>(null);

  const anchor = () => {
    const root = surface.current;
    let parent = selection.current?.startContainer;
    if (!root || !parent || !root.contains(parent)) return root?.lastElementChild;
    if (parent === root) return root.children[Math.max(0, selection.current!.startOffset - 1)];
    while (parent.parentNode && parent.parentNode !== root) parent = parent.parentNode;
    return parent instanceof HTMLElement ? parent : root.lastElementChild;
  };
  const insertion = (block: Exclude<WritingBlock, { runs: unknown }>, preceding = anchor()) => {
    const root = surface.current;
    if (!root) return;
    const figure = makeEmbeddedBlock(block, kind, true);
    if (preceding?.parentNode === root) preceding.after(figure);
    else root.append(figure);
    if (!figure.nextSibling || figure.nextElementSibling?.matches('figure')) {
      figure.after(makeTextBlock({ kind: 'paragraph', runs: [] }, kind));
    }
    setSelected({ id: block.id, kind: block.kind });
    changed();
  };
  const upload = async (file: File) => {
    if (busy) return;
    const preceding = anchor();
    setBusy(true);
    setError('');
    try {
      const { assetId } = await storeImageAsset(file, { maxSize: 1600, keepAlpha: file.type === 'image/png', source: 'production document' });
      insertion({ kind: 'image', id: createId('document-image'), assetId, alt: file.name, width: .65 }, preceding);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('writing.imageError'));
    } finally {
      setBusy(false);
    }
  };

  const findSelected = () => selected && surface.current?.querySelector<HTMLElement>(
    `[data-document-block-id="${CSS.escape(selected.id)}"]`,
  );
  const choose = (node: EventTarget | Node | null) => {
    const figure = figureOf(node);
    const id = figure?.dataset.documentBlockId;
    if (!id || !surface.current?.contains(figure)) setSelected((previous) => previous ? null : previous);
    else {
      const blockKind = figure?.dataset.blockKind === 'image' ? 'image' : 'table';
      setSelected((previous) => previous?.id === id ? previous : { id, kind: blockKind });
    }
  };
  const align = (alignment: WritingAlignment) => {
    const figure = findSelected();
    if (!figure) return false;
    setEmbeddedBlockAlignment(figure, alignment);
    changed();
    return true;
  };
  const remove = () => {
    const figure = findSelected();
    if (!figure) return;
    figure.remove();
    setSelected(null);
    changed();
  };
  const addTable = () => {
    insertion({ kind: 'table', id: createId('document-table'), rows: [['Column 1', 'Column 2'], ['', '']], width: 1 });
  };
  const addTableCells = (direction: 'row' | 'column') => {
    const figure = findSelected();
    if (!figure) return;
    const block = readEmbeddedBlock(figure);
    if (block?.kind !== 'table') return;
    const width = block.rows[0].length;
    const rows = direction === 'row'
      ? [...block.rows, Array.from({ length: width }, () => '')]
      : block.rows.map((row, index) => [...row, index === 0 ? `Column ${width + 1}` : '']);
    const next: WritingTableBlock = { ...block, rows, align: figure.style.textAlign as WritingAlignment };
    figure.replaceWith(makeEmbeddedBlock(next, kind, true));
    changed();
  };
  const start = (event: PointerEvent<HTMLDivElement>) => {
    choose(event.target);
    if (!(event.target instanceof HTMLElement) || !event.target.matches('[data-writing-resize]')) return;
    const figure = figureOf(event.target);
    if (!figure || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    resize.current = { figure, x: event.clientX, width: Number(figure.dataset.width) || 1,
      direction: figure.style.textAlign === 'center' ? 2 : figure.style.textAlign === 'right' ? -1 : 1 };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const active = resize.current;
    const fullWidth = surface.current?.clientWidth;
    if (!active || !fullWidth) return;
    setEmbeddedBlockWidth(active.figure, active.width + (event.clientX - active.x) * active.direction / fullWidth);
  };
  const finish = () => {
    if (!resize.current) return;
    resize.current = null;
    changed();
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.target instanceof HTMLElement) || !event.target.matches('[data-writing-resize]')) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const figure = figureOf(event.target);
    if (!figure) return;
    event.preventDefault();
    setEmbeddedBlockWidth(figure, (Number(figure.dataset.width) || 1) + (event.key === 'ArrowLeft' ? -.05 : .05));
    changed();
  };

  return { selected, error, busy, upload, choose, align, remove, addTable, addTableCells, start, move, finish, key };
}
