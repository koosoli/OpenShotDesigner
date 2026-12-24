import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, FilePlus2, Files, GripVertical, ListTree, Plus, Printer, Upload, X } from 'lucide-react';
import { MergeDocuments } from './MergeDocuments';
import { folderFileTypes } from '../../utils/pdf/folderDocuments';
import type { useProductionFolder } from './useProductionFolder';
import { isBuiltInPrintSection, PRINT_CATALOG, PRINT_SECTION_LABELS, type BuiltInPrintSection, type ProductionFolder } from '../../domain/printing/productionFolder';
import { insertPrintSection, FULL_PAGE, type PagePlacement } from '../../domain/printing/pagePlacement';
import type { FolderPresentation } from '../../domain/printing/presentation';

import { PrintPageLayout } from './PrintPageLayout';
import { FolderFormatFields } from './PrintFormatFields';
import { CONTENTS_SECTION, type PrintPageLayoutOverride } from '../../domain/printing/pageLayout';
import type { PreviewInput } from './usePrintPreview';
import type { ChangePacketPages } from '../../domain/printing/pageArrangement';

export const printSectionLabels = PRINT_SECTION_LABELS;
const dossierEssentials: BuiltInPrintSection[] = ['productioncover', 'synopsis', 'treatment', 'noteofintent'];

export function PrintPacketOrder({ title, folder, onChange, onPlacement, onPreview, onSingle, onPrintPdf, onImport, revision, onPreviewFolder, onFormat, hasLogo, onPageLayout, onArrangePages, onClientPlan, children }: {
  title: string;
  folder: ProductionFolder;
  onChange: (sections: string[], moved?: string) => void;
  onPlacement: (section: string, placement: PagePlacement) => void;
  onPreview: (section: string) => Promise<Uint8Array>;
  onSingle: (section: BuiltInPrintSection) => void;
  onPrintPdf: (section: string) => void;
  onImport: ReturnType<typeof useProductionFolder>['addDocuments'];
  revision: object;
  onPreviewFolder: () => Promise<PreviewInput>;
  onFormat: (patch: FolderPresentation) => void;
  hasLogo?: boolean;
  onPageLayout: (section: string, page: number, layout: PrintPageLayoutOverride) => void;
  onArrangePages: (change: ChangePacketPages) => void;
  /** Open the client production plan preset; absent while it is already open. */
  onClientPlan?: () => void;
  children: (section: string) => ReactNode;
}) {
  const { sections, placements = {}, pdfs = [] } = folder;
  const [selected, setSelected] = useState<string>();
  const [view, setView] = useState<'section' | 'folder' | 'contents'>('section');
  const [startSection, setStartSection] = useState<string>();
  const select = (section: string) => { setSelected(section); setView('section'); };
  const [dragging, setDragging] = useState<string>();
  const [importing, setImporting] = useState(false);
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const replacement = useRef<string | undefined>(undefined);
  const label = (section: string) => isBuiltInPrintSection(section) ? PRINT_SECTION_LABELS[section]
    : pdfs.find((pdf) => pdf.id === section)?.name ?? 'Imported PDF';
  const importFiles = async (files: File[], slot?: number) => {
    if (files.length === 0) return;
    const replaceId = replacement.current;
    replacement.current = undefined;
    setImporting(true);
    setError('');
    try {
      const { id, errors } = await onImport(files, slot, replaceId);
      if (id) select(id);
      setError(errors.join('\n'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not add the documents.');
    } finally {
      setImporting(false);
    }
  };
  const pickFiles = (replaceId?: string, accept = folderFileTypes) => {
    replacement.current = replaceId;
    if (!input.current) return;
    input.current.accept = accept;
    input.current.multiple = !replaceId;
    input.current.click();
  };
  const [dropSlot, setDropSlot] = useState<number>();
  const [search, setSearch] = useState('');
  const current = selected && sections.includes(selected) ? selected : sections[0];
  const filter = search.trim().toLowerCase();
  const catalog = Object.entries({ ...PRINT_CATALOG, 'Imported PDFs': pdfs.map((pdf) => pdf.id) })
    .map(([group, ids]) => ({ group, ids: ids.filter((id) => group.toLowerCase().includes(filter) || label(id).toLowerCase().includes(filter)) }))
    .filter(({ ids }) => ids.length > 0);
  const resetDrag = () => { setDragging(undefined); setDropSlot(undefined); };
  const start = (event: DragEvent, section: string) => {
    event.dataTransfer.setData('text/plain', section);
    event.dataTransfer.effectAllowed = sections.includes(section) ? 'move' : 'copy';
    setDragging(section);
  };
  const over = (event: DragEvent, slot: number) => {
    if (!dragging && (importing || !event.dataTransfer.types.includes('Files'))) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = dragging && sections.includes(dragging) ? 'move' : 'copy';
    setDropSlot(slot);
  };
  const drop = (event: DragEvent, slot: number) => {
    if (!dragging) {
      if (importing || !event.dataTransfer.files.length) return;
      event.preventDefault();
      event.stopPropagation();
      replacement.current = undefined;
      void importFiles(Array.from(event.dataTransfer.files), slot);
      resetDrag();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    onChange(insertPrintSection(sections, dragging, slot), dragging);
    select(dragging);
    resetDrag();
  };
  const dropIndex = (event: DragEvent<HTMLElement>, index: number) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return event.clientY < bounds.top + bounds.height / 2 ? index : index + 1;
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-line overflow-auto bg-surface-muted text-ink md:grid-cols-[minmax(12rem,0.8fr)_minmax(15rem,1fr)_minmax(17rem,1.6fr)] md:divide-x md:divide-y-0">
      <section aria-label="Available sections" className="flex min-h-0 flex-col overflow-auto px-4 py-4">
        <h3 className="mb-2 text-sm font-semibold">Available sections</h3>
        <div className="mb-3 grid gap-1">
          <button type="button" disabled={importing} onClick={() => pickFiles(undefined, '.pdf,application/pdf')}
            className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-2 text-xs font-medium hover:bg-surface-hover disabled:opacity-50">
            <Upload size={15} />Import PDFs
          </button>
          <button type="button" disabled={importing} onClick={() => pickFiles(undefined, '.docx,.canvas')}
            className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-2 text-xs font-medium hover:bg-surface-hover">
            <FilePlus2 size={15} />Import Word or Canvas
          </button>
          <button type="button" disabled={importing} onClick={() => setMerging(true)}
            className="inline-flex items-center gap-2 rounded-md bg-accent px-2.5 py-2 text-xs font-semibold text-white hover:bg-accent-hover">
            <Files size={15} />Merge PDFs
          </button>
          <p className="text-xs leading-relaxed text-ink-muted">Word (.docx) text and tables reflow. JSON Canvas (.canvas) links and files appear as labels. For exact layout or images, import a PDF.</p>
          {importing && <p role="status" className="text-xs">Importing documents…</p>}
          {error && <p role="alert" className="text-xs whitespace-pre-line wrap-anywhere text-danger">{error}</p>}
          {merging && <MergeDocuments pdfs={pdfs} onClose={() => setMerging(false)} onAdd={async file => {
            const { id, errors } = await onImport([file]);
            if (!id) throw new Error(errors.join('\n') || 'Could not save this PDF.');
            select(id);
            setMerging(false);
          }} />}
          <input ref={input} hidden type="file" accept={folderFileTypes} multiple
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = '';
              void importFiles(files);
            }} />
          <button type="button" onClick={() => {
            onChange([...dossierEssentials, ...sections.filter((section) => !dossierEssentials.some((item) => item === section))]);
            select('productioncover');
          }} className="inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium hover:bg-surface-hover">
            <Plus size={15} /> Add dossier essentials
          </button>
          {onClientPlan && <button type="button" onClick={onClientPlan}
            className="inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium hover:bg-surface-hover">
            <Files size={15} /> Client production plan preset
          </button>}
        </div>
        <input type="search" aria-label="Find a print section" placeholder="Find a section" value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          className="mb-2 w-full rounded-md border border-line bg-field px-2.5 py-1.5 text-xs" />
        {catalog.map(({ group, ids }) => <section key={group} aria-label={group} className="mb-3">
          <h4 className="mb-1 px-1 text-xs font-semibold text-ink-muted">{group}</h4>
          <ul className="grid gap-1">
          {ids.map((section) => {
            const included = sections.includes(section);
            return (
              <li key={section}>
                <button type="button" draggable={!included} disabled={included}
                  aria-label={`Add ${label(section)}`} onDragStart={(event) => start(event, section)} onDragEnd={resetDrag}
                  onClick={() => { onChange([...sections, section]); select(section); }}
                  className="flex w-full items-center gap-2 rounded-md border border-line bg-surface px-2 py-2 text-left text-xs hover:bg-surface-hover enabled:cursor-grab disabled:opacity-45">
                  <GripVertical size={14} aria-hidden="true" className="shrink-0 text-ink-muted" />
                  <span className="flex-1 wrap-anywhere">{label(section)}</span>
                  {!included && <Plus size={14} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
          </ul>
        </section>)}
        {catalog.length === 0 && <p className="px-1 text-xs text-ink-muted" role="status">No matching sections.</p>}
      </section>
      <section aria-label="Production folder order" className="min-h-0 overflow-auto px-4 py-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="break-words text-sm font-semibold">{folder.presentation?.title || title || 'Production folder'}</h3>
          <span className="shrink-0 text-xs tabular-nums text-ink-muted">{sections.length} sections</span>
        </div>
        <p className="mb-3 mt-1 text-xs text-ink-muted">Drop sections, PDF, Word or Canvas files here. Drag them into print order.</p>
        <button type="button" disabled={!sections.length} aria-pressed={view === 'folder'}
          className="mb-1 flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold hover:bg-surface-hover disabled:opacity-40"
          onClick={() => { setStartSection(undefined); setView('folder'); }}><ListTree size={15} /> Preview whole folder</button>
        <FolderFormatFields title={title} value={folder.presentation} hasLogo={hasLogo} onChange={onFormat} />
        {!!folder.pageArrangement?.removed?.length && <button type="button"
          onClick={() => onArrangePages((current) => ({ ...current, removed: undefined }))}
          className="mb-2 w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-left text-xs font-medium hover:bg-surface-hover">
          Restore all removed pages
        </button>}
        {folder.presentation?.contents && sections.length > 0 && <button type="button"
          aria-pressed={view === 'contents'} onClick={() => setView('contents')}
          className="mb-2 w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-left text-xs font-medium hover:bg-surface-hover">
          Preview table of contents
        </button>}
        <ol aria-label="Sections in print order"
          className={`grid min-h-24 content-start gap-1.5 rounded-lg border border-dashed p-2 ${dragging ? 'border-accent' : 'border-line-strong'}`}
          onDragOver={(event) => over(event, sections.length)} onDrop={(event) => drop(event, sections.length)}>
          {sections.map((section, index) => (
            <li key={section} onDragOver={(event) => over(event, dropIndex(event, index))}
              onDrop={(event) => drop(event, dropIndex(event, index))}
              className={`relative flex items-center gap-0.5 rounded-md border bg-surface ${current === section ? 'border-accent' : 'border-line'}`}>
              {dragging && dropSlot === index && <div className="pointer-events-none absolute -top-1 left-0 right-0 h-0.5 bg-accent" />}
              <button type="button" draggable aria-pressed={current === section} aria-label={`Layout for ${label(section)}`}
                onClick={() => select(section)} onDragStart={(event) => start(event, section)} onDragEnd={resetDrag}
                className="flex min-w-0 flex-1 cursor-grab items-center gap-1.5 rounded-md p-2 text-left text-xs font-medium hover:bg-surface-hover">
                <GripVertical size={14} aria-hidden="true" className="shrink-0 text-ink-muted" />
                <span className="wrap-anywhere">{label(section)}</span>
              </button>
              <button type="button" className="rounded p-1 hover:bg-surface-hover disabled:opacity-25" disabled={index === 0}
                onClick={() => onChange(insertPrintSection(sections, section, index - 1), section)}
                aria-label={`Move ${label(section)} up`}><ChevronUp size={14} /></button>
              <button type="button" className="rounded p-1 hover:bg-surface-hover disabled:opacity-25" disabled={index === sections.length - 1}
                onClick={() => onChange(insertPrintSection(sections, section, index + 2), section)}
                aria-label={`Move ${label(section)} down`}><ChevronDown size={14} /></button>
              <button type="button" className="rounded p-1 hover:bg-surface-hover"
                aria-label={`Open ${label(section)} for single printing`} title="Open for single printing"
                onClick={() => isBuiltInPrintSection(section) ? onSingle(section) : onPrintPdf(section)}><Printer size={14} /></button>
              <button type="button" className="rounded p-1 hover:bg-surface-hover" aria-label={`Remove ${label(section)}`}
                onClick={() => onChange(sections.filter((item) => item !== section))}><X size={14} /></button>
            </li>
          ))}
          {!sections.length && <li className="p-3 text-center text-xs text-ink-muted">Drag or add a section to begin.</li>}
          {dragging && dropSlot === sections.length && <li aria-hidden="true" className="h-0.5 bg-accent" />}
        </ol>
      </section>
      {view !== 'section' && sections.length > 0 ? <PrintPageLayout key={view} title={folder.presentation?.title || 'Production folder'}
        revision={revision} onPreview={onPreviewFolder} initialSection={view === 'contents' ? CONTENTS_SECTION : startSection}
        layouts={folder.pageLayouts} onPageLayout={onPageLayout} onArrangePages={onArrangePages}
        hasCustomOrder={!!folder.pageArrangement?.order?.length} /> : current ? <PrintPageLayout key={current} title={label(current)} value={placements[current] ?? FULL_PAGE}
        revision={revision} onChange={(placement) => onPlacement(current, placement)} onPreview={() => onPreview(current)}>
          {children(current)}
          <button type="button" onClick={() => { setStartSection(current); setView('folder'); }}
            className="rounded border border-line px-2.5 py-1.5 text-xs font-medium hover:bg-surface-hover">Format individual pages</button>
          {!isBuiltInPrintSection(current) && <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-ink-muted">Imported PDF · {pdfs.find((pdf) => pdf.id === current)?.pages} pages</span>
            <button type="button" onClick={() => pickFiles(current)} disabled={importing}
              className="rounded border border-line px-2 py-1.5 hover:bg-surface-hover">Replace PDF</button>
          </div>}
        </PrintPageLayout>
        : <div className="p-4 text-xs text-ink-muted">Add a section to set its page layout.</div>}
    </div>
  );
}
