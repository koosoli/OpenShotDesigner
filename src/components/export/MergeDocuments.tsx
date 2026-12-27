import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Download, FilePlus2, Files, FolderPlus, X } from 'lucide-react';
import type { PDFDocument } from 'pdf-lib';
import { createId } from '../../domain/ids';
import { mergePageIndices } from '../../domain/printing/mergePages';
import type { FolderPdf } from '../../domain/printing/productionFolder';
import { downloadBlob } from '../../utils/download';
import { readFolderPdf } from '../../utils/pdf/folderPdfAssets';
import { asFolderPdf, folderFileTypes, mergeDocuments, openFolderPdf, pdfFile } from '../../utils/pdf/folderDocuments';
import { useLanguage } from '../../i18n/LanguageContext';

interface Source {
  id: string;
  name: string;
  document: PDFDocument;
  range: string;
}

const button = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold hover:bg-surface-hover disabled:opacity-40';
const icon = 'grid size-9 place-items-center rounded-lg hover:bg-surface-hover disabled:opacity-30';
const message = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback;

export function MergeDocuments({ pdfs, onAdd, onClose }: {
  pdfs: FolderPdf[];
  onAdd: (file: File) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [busy, setBusy] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [title, setTitle] = useState(() => t('shell.export.mergedDocuments'));
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function add(files: (File | FolderPdf)[]) {
    if (busy || !files.length) return;
    const added: Source[] = [];
    const failures: string[] = [];
    try {
      for (const source of files) {
        setBusy(t('export.openingFile', { name: source.name }));
        try {
          const file = 'id' in source ? pdfFile(source.name, await readFolderPdf(source)) : await asFolderPdf(source);
          const document = await openFolderPdf(file);
          added.push({ id: createId('merge-source'), name: source.name, document, range: '' });
        } catch (error) {
          failures.push(`${source.name}: ${message(error, t('export.processFailed'))}`);
        }
      }
      setSources(current => [...current, ...added]);
      setErrors(current => [...current, ...failures]);
    } finally { setBusy(''); }
  }

  function move(index: number, offset: number) {
    const next = [...sources];
    next.splice(index + offset, 0, ...next.splice(index, 1));
    setSources(next);
  }
  const selections = sources.map(source => {
    try { return { count: mergePageIndices(source.range, source.document.getPageCount()).length }; }
    catch (error) { return { count: 0, error: message(error, t('export.processFailed')) }; }
  });
  const total = selections.reduce((sum, item) => sum + item.count, 0);
  const disabled = !!busy || !total || errors.length > 0 || selections.some(item => item.error);
  async function finish(attach: boolean) {
    if (disabled) return;
    setBusy(t('export.combiningPages'));
    try {
      const name = title.trim() || t('shell.export.mergedDocuments');
      const file = pdfFile(name, await mergeDocuments(sources, name));
      if (attach) await onAdd(file);
      else downloadBlob(file, file.name);
    } catch (error) { setErrors([message(error, t('export.processFailed'))]); }
    finally { setBusy(''); }
  }

  return (
    <dialog ref={dialog} aria-label={t('export.mergePdfs')}
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      onDragOver={event => { event.preventDefault(); event.stopPropagation(); }}
      onDrop={event => { event.preventDefault(); event.stopPropagation(); void add(Array.from(event.dataTransfer.files)); }}
      className="m-auto w-[min(42rem,96vw)] max-w-none max-h-[92dvh] rounded-2xl border border-line bg-surface text-ink shadow-2xl backdrop:bg-black/60">
      <header className="flex items-center gap-3 p-4 border-b border-line">
        <Files className="text-accent-ink" size={20} />
        <h2 className="mr-auto font-semibold">{t('export.mergePdfs')}</h2>
        <button type="button" className={icon} aria-label={t('export.closeMerger')} disabled={!!busy} onClick={onClose}><X size={18} /></button>
      </header>
      <div className="p-4 space-y-3">
        <button type="button" className="w-full rounded-xl border border-dashed border-line-strong bg-surface-sunken p-4 hover:border-accent"
          disabled={!!busy} onClick={() => input.current?.click()}>
          <span className="flex items-center justify-center gap-2 text-sm text-accent-ink font-semibold"><FilePlus2 size={17} />{t('export.chooseFiles')}</span>
          <span className="text-xs text-ink-muted">PDF · Word (.docx) · JSON Canvas (.canvas)</span>
        </button>
        <input ref={input} hidden type="file" multiple accept={folderFileTypes} aria-label={t('export.filesToMerge')}
          onChange={event => { void add(Array.from(event.target.files ?? [])); event.target.value = ''; }} />
        <p className="text-xs text-ink-muted leading-relaxed">{t('export.mergeHint')}</p>
        {pdfs.length > 0 && <select aria-label={t('export.addImportedPdf')} value="" disabled={!!busy}
          className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm"
          onChange={event => { const pdf = pdfs.find(item => item.id === event.target.value); if (pdf) void add([pdf]); }}>
          <option value="" disabled>{t('export.addExistingPdf')}</option>
          {pdfs.map(pdf => <option key={pdf.id} value={pdf.id}>{t('export.pdfPages', { name: pdf.name, pages: pdf.pages })}</option>)}
        </select>}
        {!!errors.length && <div role="alert" className="rounded-lg bg-danger-soft text-danger text-xs p-3 wrap-anywhere">
          {errors.map((error, i) => <p key={i}>{error}</p>)}
          <button type="button" onClick={() => setErrors([])} className="mt-2 font-semibold underline">{t('export.dismissContinue')}</button>
        </div>}
        {sources.length > 0 && <>
          <p className="text-xs text-ink-muted">{t('export.choosePagesHint')}</p>
          <ol className="space-y-2" aria-label={t('export.mergeOrder')}>
            {sources.map((source, i) => (
              <li key={source.id} className="flex flex-wrap gap-2 items-center p-2 rounded-xl border border-line">
                <span className="text-xs tabular-nums text-ink-muted px-1">{i + 1}</span>
                <div className="flex-1 min-w-32">
                  <p className="text-sm font-semibold wrap-anywhere">{source.name}</p>
                  <p className="text-xs text-ink-muted">{t('export.pagesOf', { count: selections[i].count, total: source.document.getPageCount() })}</p>
                </div>
                <input value={source.range} disabled={!!busy} placeholder={t('export.allPages')} aria-label={t('export.pagesFrom', { name: source.name })}
                  aria-invalid={!!selections[i].error} maxLength={1024}
                  className="rounded-lg border border-line-strong bg-field px-2 py-2 text-xs w-28"
                  onChange={event => setSources(sources.map(item => item === source ? { ...item, range: event.target.value } : item))} />
                <div className="flex ml-auto">
                  <button type="button" disabled={!!busy || !i} aria-label={t('export.moveUpFile', { name: source.name })} className={icon} onClick={() => move(i, -1)}><ArrowUp size={16} /></button>
                  <button type="button" disabled={!!busy || i === sources.length - 1} aria-label={t('export.moveDownFile', { name: source.name })} className={icon} onClick={() => move(i, 1)}><ArrowDown size={16} /></button>
                  <button type="button" disabled={!!busy} aria-label={t('export.removeFile', { name: source.name })} className={icon} onClick={() => setSources(sources.filter(item => item !== source))}><X size={16} /></button>
                </div>
                {selections[i].error && <p className="basis-full text-xs text-danger" role="alert">{selections[i].error}</p>}
              </li>
            ))}
          </ol>
          <label className="flex items-center gap-2 text-xs font-medium">{t('export.pdfName')}
            <input value={title} onChange={event => setTitle(event.target.value)} maxLength={120} disabled={!!busy}
              className="flex-1 min-w-0 rounded-lg bg-field border border-line-strong p-2 text-sm" />
          </label>
        </>}
      </div>
      <footer className="flex items-center flex-wrap gap-2 border-t border-line p-4">
        <span role="status" className="mr-auto text-xs text-ink-muted wrap-anywhere">{busy || t(total === 1 ? 'export.pageCountOne' : 'export.pageCountMany', { count: total })}</span>
        <button type="button" className={button} disabled={disabled} onClick={() => void finish(false)}><Download size={15} />{t('export.downloadPdf')}</button>
        <button type="button" className={`${button} bg-accent text-white hover:!bg-accent-hover`} disabled={disabled}
          onClick={() => void finish(true)}><FolderPlus size={15} />{t('export.addToFolder')}</button>
      </footer>
    </dialog>
  );
}
