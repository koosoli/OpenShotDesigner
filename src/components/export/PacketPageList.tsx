import { useState, type DragEvent } from 'react';
import { ChevronDown, ChevronUp, GripVertical, Trash2 } from 'lucide-react';
import { movePacketPage, setPacketPageRemoved, sourcePageKey, type ChangePacketPages, type PrintSourcePage } from '../../domain/printing/pageArrangement';
import type { PacketPage } from '../../domain/printing/pageLayout';
import { useLanguage } from '../../i18n/LanguageContext';

const pageLabel = ({ source, title }: PacketPage, format: (title: string, page: number | undefined) => string) => format(title, source?.page);
const actionClass = 'shrink-0 rounded p-1.5 hover:bg-surface-hover disabled:opacity-30';

export function PacketPageList({ pages, removed, activePage, hasCustomOrder, isCurrent, onNavigate, onArrange }: {
  pages: PacketPage[];
  removed: PacketPage[];
  activePage: number;
  hasCustomOrder: boolean;
  isCurrent: boolean;
  onNavigate: (page: number) => void;
  onArrange: (change: ChangePacketPages) => void;
}) {
  const { t } = useLanguage();
  const labelOf = (page: PacketPage) => pageLabel(page, (title, pageNumber) => t('export.sourcePage', { title, page: pageNumber ?? '' }));
  const [dragging, setDragging] = useState<PrintSourcePage>();
  const [slot, setSlot] = useState<number>();
  const rows = pages.flatMap((page, index) => page.source ? [{ page, number: index + 1, source: page.source }] : []);
  const sources = rows.map(({ source }) => source);
  const move = (source: PrintSourcePage, target: number) => {
    onArrange((current) => movePacketPage(current, sources, source, target));
  };
  const stop = () => { setDragging(undefined); setSlot(undefined); };
  const dropSlot = (event: DragEvent<HTMLLIElement>, index: number) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return event.clientY < bounds.top + bounds.height / 2 ? index : index + 1;
  };

  return <details className="rounded-md border border-line bg-surface-muted p-2 text-xs">
    <summary className="cursor-pointer rounded px-1 py-1 font-semibold">{t('export.arrangePages')}</summary>
    <fieldset disabled={!isCurrent} className="mt-1 grid min-w-0 gap-2">
      {rows.length > 0 && <ol aria-label={t('export.pagesInOrder')} className="grid max-h-56 gap-1 overflow-y-auto p-1">
        {rows.map(({ page, number, source }, index) => {
          const label = labelOf(page);
          return <li key={sourcePageKey(source)}
            className={`relative flex items-center rounded border bg-surface ${activePage === number ? 'border-accent' : 'border-line'}`}
            onDragOver={(event) => {
              if (!dragging || !isCurrent) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = 'move';
              setSlot(dropSlot(event, index));
            }} onDrop={(event) => {
              if (!dragging || !isCurrent) return;
              event.preventDefault();
              move(dragging, dropSlot(event, index));
              stop();
            }}>
            {dragging && slot === index && <div className="pointer-events-none absolute -top-0.5 left-0 right-0 h-0.5 bg-accent" />}
            {dragging && index === rows.length - 1 && slot === rows.length &&
              <div className="pointer-events-none absolute -bottom-0.5 left-0 right-0 h-0.5 bg-accent" />}
            <button type="button" draggable={isCurrent} aria-current={activePage === number ? 'page' : undefined}
              aria-label={t('export.previewNamed', { label })} className="flex min-w-0 flex-1 cursor-grab items-center gap-1.5 rounded p-1.5 text-left hover:bg-surface-hover"
              onClick={() => onNavigate(number)} onDragStart={(event) => {
                event.dataTransfer.setData('text/plain', sourcePageKey(source));
                event.dataTransfer.effectAllowed = 'move';
                setDragging(source);
              }} onDragEnd={stop}>
              <GripVertical size={14} className="shrink-0 text-ink-muted" aria-hidden="true" />
              <span className="shrink-0 font-semibold tabular-nums">{page.folio ?? number}</span>
              <span className="min-w-0 break-words">{label}</span>
            </button>
            <button type="button" className={actionClass} disabled={index === 0} title={t('export.moveUp')}
              aria-label={t('export.moveUpNamed', { label })} onClick={() => move(source, index - 1)}><ChevronUp size={14} /></button>
            <button type="button" className={actionClass} disabled={index === rows.length - 1} title={t('export.moveDown')}
              aria-label={t('export.moveDownNamed', { label })} onClick={() => move(source, index + 2)}><ChevronDown size={14} /></button>
            <button type="button" className={actionClass} disabled={rows.length === 1} title={t('export.removePageFolder')}
              aria-label={t('export.removeFromFolderNamed', { label })}
              onClick={() => onArrange((current) => setPacketPageRemoved(current, source, true))}><Trash2 size={14} /></button>
          </li>;
        })}
      </ol>}
      {hasCustomOrder && <button type="button" className="justify-self-start rounded px-1.5 py-1 font-medium hover:bg-surface-hover"
        onClick={() => onArrange((current) => ({ ...current, order: undefined }))}>{t('export.resetPageOrder')}</button>}
      {removed.length > 0 && <div className="grid gap-1">
        <p className="px-1 font-semibold text-ink-muted">{t('export.removedPages')}</p>
        <ul className="max-h-36 overflow-y-auto">
          {removed.map((page) => page.source && <li key={sourcePageKey(page.source)} className="flex items-center justify-between gap-2 px-1">
            <span>{labelOf(page)}</span>
            <button type="button" className={actionClass} aria-label={t('export.restoreNamed', { label: labelOf(page) })}
              onClick={() => {
                const source = page.source;
                if (source) onArrange((current) => setPacketPageRemoved(current, source, false));
              }}>{t('common.restore')}</button>
          </li>)}
        </ul>
      </div>}
    </fieldset>
  </details>;
}
