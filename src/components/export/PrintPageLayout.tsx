import { useRef, useState, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Move } from 'lucide-react';
import { fitPagePlacement, FULL_PAGE, MIN_PAGE_SCALE, type PagePlacement } from '../../domain/printing/pagePlacement';
import { usePrintPreview, type PreviewInput } from './usePrintPreview';
import { CONTENTS_SECTION, type PageLayouts, type PrintPageLayoutOverride } from '../../domain/printing/pageLayout';
import { IndividualPageFields } from './IndividualPageFields';
import { PacketPageList } from './PacketPageList';
import type { ChangePacketPages } from '../../domain/printing/pageArrangement';
import { useLanguage } from '../../i18n/LanguageContext';

export function PrintPageLayout({ title, value, onChange, onPreview, revision, children, initialSection, section, layouts, onPageLayout, onArrangePages, hasCustomOrder = false }: {
  title: string;
  value?: PagePlacement;
  onChange?: (placement: PagePlacement) => void;
  onPreview: () => Promise<PreviewInput>;
  revision: object;
  children?: React.ReactNode;
  initialSection?: string;
  section?: string;
  layouts?: PageLayouts;
  onPageLayout?: (section: string, page: number, layout: PrintPageLayoutOverride) => void;
  onArrangePages?: (change: ChangePacketPages) => void;
  hasCustomOrder?: boolean;
}) {
  const { t } = useLanguage();
  const page = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: 'move' | 'resize'; x: number; y: number; placement: PagePlacement } | null>(null);
  const { preview, renderedPage, error, page: pageNumber, pages, pageMap, removedPages, isCurrent, navigate, refresh } = usePrintPreview(onPreview, revision, initialSection);
  const currentPage = pageMap?.[pageNumber - 1] ?? renderedPage;
  const pageSection = currentPage?.section ?? section;
  const sectionPage = currentPage?.sectionPage ?? pageNumber;
  const contentsPage = pageMap?.findIndex((item) => item.section === CONTENTS_SECTION) ?? -1;
  const [draft, setDraft] = useState<PagePlacement>();
  const pending = useRef<PagePlacement | undefined>(undefined);
  const placement = draft ?? value ?? FULL_PAGE;
  const update = (patch: Partial<PagePlacement>) => onChange?.(fitPagePlacement({ ...placement, ...patch }));
  const start = (event: PointerEvent<HTMLButtonElement>, mode: 'move' | 'resize') => {
    if (!event.isPrimary || event.button !== 0) return;
    drag.current = { mode, x: event.clientX, y: event.clientY, placement };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const adjust = (event: PointerEvent<HTMLButtonElement>) => {
    const active = drag.current;
    const bounds = page.current?.getBoundingClientRect();
    if (!active || !bounds?.width || !bounds.height) return;
    const dx = (event.clientX - active.x) / bounds.width;
    const dy = (event.clientY - active.y) / bounds.height;
    const base = active.placement;
    if (active.mode === 'move') {
      pending.current = fitPagePlacement({ ...base, x: base.x + dx, y: base.y + dy });
    } else {
      const delta = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
      const scale = Math.min(1 - base.x, 1 - base.y, base.scale + delta);
      pending.current = fitPagePlacement({ ...base, scale });
    }
    setDraft(pending.current);
  };
  const stop = () => {
    drag.current = null;
    if (pending.current) onChange?.(pending.current);
    pending.current = undefined;
    setDraft(undefined);
  };
  const position = { left: `${placement.x * 100}%`, top: `${placement.y * 100}%`,
    width: `${placement.scale * 100}%`, height: `${placement.scale * 100}%` };

  return (
    <section aria-label={t('export.pageLayout')} className="min-w-0 space-y-3 overflow-auto bg-surface p-4 text-ink">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-sm font-semibold">{t('export.pageLayout')}</h3>
        <p className="text-xs text-ink-muted">{title}</p>
      </div>
      {children}
      {onArrangePages && <PacketPageList pages={pageMap ?? []} removed={removedPages ?? []} activePage={pageNumber}
        hasCustomOrder={hasCustomOrder} isCurrent={isCurrent} onNavigate={navigate} onArrange={onArrangePages} />}
      {pages !== undefined && <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <button type="button" className="rounded border border-line p-1 disabled:opacity-30" aria-label={t('export.previousPage')}
          disabled={pageNumber === 1} onClick={() => navigate(pageNumber - 1)}><ChevronLeft size={16} /></button>
        <label className="flex items-center gap-1">{t('export.page')}
          <select aria-label={t('export.previewPage')} value={pageNumber} className="rounded border border-line bg-field px-1 py-0.5"
            onChange={(event) => navigate(Number(event.target.value))}>
            {Array.from({ length: pages }, (_, index) => <option key={index} value={index + 1}>
              {pageMap?.[index] ? `${pageMap[index].folio ?? index + 1} · ${pageMap[index].title}` : index + 1}
            </option>)}
          </select>
          {t('export.ofPages', { pages })}
        </label>
        <button type="button" className="rounded border border-line p-1 disabled:opacity-30" aria-label={t('export.nextPage')}
          disabled={pageNumber === pages} onClick={() => navigate(pageNumber + 1)}><ChevronRight size={16} /></button>
        {contentsPage >= 0 && <button type="button" onClick={() => navigate(contentsPage + 1)}
          className="rounded border border-line px-2 py-1 hover:bg-surface-hover">{t('export.goContents')}</button>}
      </div>}
      {!error && (preview || renderedPage) && pageSection && onPageLayout && <IndividualPageFields key={`${pageSection}:${sectionPage}`}
        format={layouts?.[pageSection]?.[sectionPage]} onChange={(layout) => onPageLayout(pageSection, sectionPage, layout)} />}
      {error ? <div role="alert" className="rounded-lg border border-line bg-warn-soft p-3 text-xs">{error}{' '}
        <button type="button" onClick={refresh} className="font-semibold underline">{t('export.tryAgain')}</button></div>
        : !preview && <p role="status" className="rounded-lg border border-line p-6 text-center text-xs text-ink-muted">{t('export.renderingPage')}</p>}
      {preview && <div ref={page} className="relative mx-auto max-w-[550px] overflow-hidden border border-slate-300 bg-white shadow-sm"
        style={{ aspectRatio: `${preview.width} / ${preview.height}` }}>
        <div className="absolute" style={position}>
          <img src={preview.source} alt={t('export.pageAlt', { page: pageNumber, title })} draggable={false} className="size-full object-fill" />
        </div>
        {onChange && <><button type="button" aria-label={t('export.moveSection')} title={t('export.dragMoveSection')}
          className="absolute touch-none cursor-move border-0 bg-transparent focus-visible:outline-2 focus-visible:outline-sky-600"
          style={position}
          onPointerDown={(event) => start(event, 'move')} onPointerMove={adjust} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
          onKeyDown={(event) => {
            const delta = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[event.key];
            if (!delta) return;
            event.preventDefault();
            update({ x: placement.x + delta[0], y: placement.y + delta[1] });
          }}>
          <Move size={16} aria-hidden="true" className="absolute left-1 top-1 rounded bg-white/90 p-0.5 text-sky-800" />
        </button>
        <button type="button" aria-label={t('export.resizeSection')} title={t('export.dragResizeSection')}
          className="absolute z-10 inline-flex size-7 -translate-x-full -translate-y-full touch-none cursor-nwse-resize items-center justify-center rounded-tl-md bg-sky-700 text-white focus-visible:outline-2 focus-visible:outline-slate-950"
          style={{ left: `${(placement.x + placement.scale) * 100}%`, top: `${(placement.y + placement.scale) * 100}%` }}
          onPointerDown={(event) => start(event, 'resize')} onPointerMove={adjust} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            update({ scale: placement.scale + (event.key === 'ArrowLeft' ? -.02 : .02) });
          }}><Maximize2 size={14} aria-hidden="true" /></button></>}
      </div>}
      {onChange && preview && <><label className="mt-3 flex items-center gap-2 text-xs">
        <span>{t('inspector.size')}</span>
        <input aria-label={t('export.sectionSize')} type="range" min={MIN_PAGE_SCALE * 100} max="100" step="1"
          className="min-w-0 flex-1 accent-accent" value={Math.round(placement.scale * 100)}
          onChange={(event) => update({ scale: event.currentTarget.valueAsNumber / 100 })} />
        <span className="w-9 text-right tabular-nums">{Math.round(placement.scale * 100)}%</span>
      </label>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        <button type="button" onClick={() => update({ x: (1 - placement.scale) / 2, y: (1 - placement.scale) / 2 })}
          className="rounded border border-line px-2 py-1.5 hover:bg-surface-hover">{t('export.center')}</button>
        <button type="button" onClick={() => onChange(FULL_PAGE)} className="rounded border border-line px-2 py-1.5 hover:bg-surface-hover">{t('export.reset')}</button>
      </div>
      <p className="mt-2 text-xs text-ink-muted">{t('export.positionHint')}</p></>}
    </section>
  );
}
