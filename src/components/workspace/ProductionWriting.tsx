import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Download, FileText, Printer, X, Focus, BookOpen, NotebookPen, AlignLeft, PanelsTopLeft } from 'lucide-react';
import { PanelTitle } from '../common/PanelHeader';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { isWritingText, WRITING_TITLES, type WritingBlock, type WritingKind } from '../../domain/productionWriting/document';
import { productionWritingKinds } from '../../domain/productionWriting/collections';
import { WritingEditor } from '../productionWriting/WritingEditor';
import { printPdfBytes } from '../../utils/printPdf';
import { CoverTemplatePicker } from '../productionWriting/CoverTemplatePicker';
import { useDialogs } from '../dialog/DialogProvider';
import type { CoverTemplate } from '../../domain/productionWriting/coverTemplates';
import { DEFAULT_PHOTO_COVER, photoCoverTitle, splitPhotoCover, type PhotoCover } from '../../domain/productionWriting/photoCover';
import { PhotoCoverEditor, type PhotoCoverPageLayout } from '../productionWriting/PhotoCoverEditor';
import { useLanguage } from '../../i18n/LanguageContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import type { I18nKey } from '../../i18n/dictionary';

/** Writing document names for display; domain titles stay English for exports/history. */
const WRITING_TITLE_KEYS: Record<WritingKind, I18nKey> = {
  cover: 'shell.writing.kind.cover', intent: 'shell.writing.kind.intent',
  synopsis: 'shell.writing.kind.synopsis', treatment: 'shell.writing.kind.treatment',
  notes: 'shell.writing.kind.notes',
};

const empty: WritingBlock[] = [];
const documentIcons = { cover: PanelsTopLeft, synopsis: AlignLeft, treatment: BookOpen, intent: FileText, notes: NotebookPen };

export function ProductionWriter({ initialKind = 'cover', onClose, printHost }: {
  initialKind?: WritingKind;
  onClose?: () => void;
  printHost?: React.RefObject<HTMLDialogElement | null>;
}) {
  const { project, commitProject, commitCurrentState } = useFloorPlan();
  const { activeCnEntry } = useWorkspaceUI();
  // 中国版 (Jamie, 2026-12-30): 梗概/故事大纲/创作意图说明/制作笔记
  // 只导演组保留，其他部门的文件只剩封面。原版不受影响。
  const cnDept = activeCnEntry?.split(':')[0];
  const visibleKinds: readonly WritingKind[] = cnDept && cnDept !== 'directing'
    ? productionWritingKinds.filter((doc) => doc === 'cover')
    : productionWritingKinds;
  const { t } = useLanguage();
  const { confirm } = useDialogs();
  const [kind, setKind] = useState(initialKind);
  useEffect(() => {
    if (!visibleKinds.includes(kind)) setKind('cover');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cnDept]);
  const [focused, setFocused] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const edited = useRef(false);
  const wordInput = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const coverStyle = project.productionDocuments?.coverStyle;
  const isPhoto = kind === 'cover' && coverStyle === 'photo';
  const documentBlocks = project.productionDocuments?.[kind] ?? empty;
  const photoPage = isPhoto ? splitPhotoCover(documentBlocks) : undefined;
  const font = project.productionDocuments?.fonts?.[kind] ?? 'sans';
  const coverHasContent = !!project.productionDocuments?.cover?.some((block) =>
    !isWritingText(block) || block.runs.some(({ text }) => text.trim()));

  const finish = () => {
    if (!edited.current) return;
    edited.current = false;
    commitCurrentState();
  };
  const close = () => {
    finish();
    onClose?.();
  };
  const appendWord = async (file: File) => {
    finish();
    setImporting(true);
    setError('');
    try {
      const { readProductionFile } = await import('../../utils/productionFileRead');
      const blocks = await readProductionFile(file);
      commitProject(previous => {
        if (previous.id !== project.id) return {};
        const documents = previous.productionDocuments;
        const existing = documents?.[kind] ?? [];
        return { productionDocuments: { ...documents, [kind]: [...existing, ...blocks] } };
      }, { label: `Append Word document to ${WRITING_TITLES[kind]}`, domain: 'project' });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('shell.writing.wordImportFailed'));
    } finally { setImporting(false); }
  };
  const change = (blocks: WritingBlock[]) => {
    edited.current = true;
    commitProject((previous) => ({
      productionDocuments: { ...previous.productionDocuments, [kind]: isPhoto
        ? [splitPhotoCover(previous.productionDocuments?.cover ?? []).heading ?? { kind: 'heading', runs: [{ text: previous.title }] }, ...blocks]
        : blocks },
    }), { label: `Edit ${WRITING_TITLES[kind].toLowerCase()}`, domain: 'project', record: false });
  };
  const changePhoto = (patch: Partial<PhotoCover>) => {
    finish();
    commitProject((previous) => {
      if (previous.id !== project.id || previous.productionDocuments?.coverStyle !== 'photo') return {};
      return { productionDocuments: { ...previous.productionDocuments, photoCover: {
        ...previous.productionDocuments.photoCover ?? DEFAULT_PHOTO_COVER, ...patch,
      } } };
    }, { label: 'Adjust production cover photo', domain: 'project' });
  };
  const changePhotoTitle = (text: string, finished?: boolean) => {
    if (finished) { finish(); return; }
    edited.current = true;
    commitProject((previous) => {
      const { heading, body } = splitPhotoCover(previous.productionDocuments?.cover ?? []);
      return { productionDocuments: { ...previous.productionDocuments, cover: [
        { ...heading, kind: 'heading', runs: text ? [{ text }] : [] }, ...body,
      ] } };
    }, { label: 'Edit production cover title', domain: 'project', record: false });
  };
  const renderEditor = (photoToolbar?: ReactNode, coverPicture?: ReactNode, photoLayout?: PhotoCoverPageLayout) =>
    <WritingEditor key={`${kind}:${kind === 'cover' && coverStyle ? coverStyle : ''}`} kind={kind} productionTitle={project.title}
      coverStyle={kind === 'cover' ? coverStyle : undefined} logo={project.logo} blocks={photoPage?.body ?? documentBlocks}
      photoToolbar={photoToolbar} coverPicture={coverPicture} photoLayout={photoLayout} font={font} onFontChange={(nextFont) => {
        finish();
        commitProject((previous) => ({
          productionDocuments: { ...previous.productionDocuments, fonts: { ...previous.productionDocuments?.fonts, [kind]: nextFont } },
        }), { label: 'Change document font', domain: 'project' });
      }} onChange={change} onFinish={finish} />;
  const applyCoverLayout = (template: CoverTemplate, replace: boolean) => {
    finish();
    commitProject((previous) => ({
      productionDocuments: {
        ...previous.productionDocuments,
        ...(replace ? { cover: template.build(previous) } : {}),
        coverStyle: template.id,
        fonts: { ...previous.productionDocuments?.fonts, cover: template.font },
      },
    }), { label: replace ? 'Apply production cover template' : 'Change production cover layout', domain: 'project' });
  };
  const exportPdf = async (print: boolean) => {
    finish();
    setExporting(true);
    try {
      const { renderWritingSection } = await import('../../utils/pdf/exportStudio');
      const { bytes, filename } = await renderWritingSection(kind, project);
      if (print) printPdfBytes(bytes, printHost?.current ?? undefined);
      else {
        const { bytesToBlob, downloadBlob } = await import('../../utils/download');
        downloadBlob(bytesToBlob(bytes, 'application/pdf'), filename);
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : t('writing.exportFailed'));
    } finally {
      setExporting(false);
    }
  };

  return (
      <div className="writing-desk flex h-full flex-col overflow-y-auto" data-focused={focused}>
        <header className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <PanelTitle icon={<NotebookPen />} title={focused ? t(WRITING_TITLE_KEYS[kind]) : t('writing.productionDocuments')} className="mr-auto" />
          {!focused && !isPhoto && <>
            <input ref={wordInput} hidden type="file" accept=".docx,.xlsx,.xls,.csv,.tsv,.pdf" onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void appendWord(file);
            }} />
            <button type="button" disabled={importing} onClick={() => wordInput.current?.click()}
              title={t('writing.appendWordTitle', { title: t(WRITING_TITLE_KEYS[kind]) })}
              className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold hover:bg-surface-hover">
              <FileText size={15} />{importing ? t('writing.importing') : t('writing.appendWord')}
            </button>
          </>}
          <button type="button" aria-pressed={focused} aria-label={t('writing.focusWriting')}
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold bg-surface-muted hover:bg-surface-hover"
            onClick={() => setFocused(!focused)}>
            <Focus size={15} />{focused ? t('writing.showTools') : t('writing.focus')}
          </button>
          <button type="button" disabled={exporting} onClick={() => { setError(''); void exportPdf(false); }}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
            <Download size={15} aria-hidden="true" /> {t('writing.downloadPdf')}
          </button>
          <button type="button" disabled={exporting} onClick={() => { setError(''); void exportPdf(true); }}
            className="inline-flex items-center gap-1.5 rounded-md border border-line px-3 py-2 text-xs font-semibold hover:bg-surface-hover disabled:opacity-50">
            <Printer size={15} aria-hidden="true" /> {t('writing.print')}
          </button>
          {onClose && <button type="button" onClick={close} aria-label={t('writing.closeDocumentEditor')} className="rounded-md p-2 hover:bg-surface-hover"><X size={18} /></button>}
        </header>
        {error && <p role="alert" className="border-b border-line bg-warn-soft px-4 py-2 text-sm text-ink">{error}</p>}
        <div role="group" aria-label={t('writing.dossierDocument')} className="writing-kinds flex gap-1 border-b border-line px-3 py-2">
          {visibleKinds.map((doc) => {
            const Icon = documentIcons[doc];
            return (
            <button type="button" key={doc} aria-pressed={kind === doc} onClick={() => { finish(); setKind(doc); setError(''); }}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-surface-hover aria-pressed:bg-accent-soft aria-pressed:text-accent-ink">
              <Icon size={16} />{t(WRITING_TITLE_KEYS[doc])}
            </button>
            );
          })}
        </div>
        {kind === 'cover' && <CoverTemplatePicker current={coverStyle} hasContent={coverHasContent}
          onLayout={(template) => applyCoverLayout(template, false)} onClear={() => {
            finish();
            commitProject((previous) => {
              const { coverStyle: _previousStyle, ...documents } = previous.productionDocuments ?? {};
              return { productionDocuments: documents };
            }, { label: 'Clear production cover layout', domain: 'project' });
          }} onApply={async (template) => {
          if (coverHasContent && !await confirm({
            title: t('shell.writing.replaceCoverTitle'),
            message: t('shell.writing.replaceCoverMessage'),
            confirmLabel: t('shell.writing.replaceCover'),
          })) return;
          applyCoverLayout(template, true);
        }} />}
        {photoPage ? <PhotoCoverEditor key={project.id} value={project.productionDocuments?.photoCover ?? DEFAULT_PHOTO_COVER}
          title={photoCoverTitle(photoPage.heading, project.title)} font={font} onChange={changePhoto} onTitleChange={changePhotoTitle}>
          {renderEditor}
        </PhotoCoverEditor> : renderEditor()}
      </div>
  );
}

function ProductionWriterDialog({ initialKind, onClose }: { initialKind: WritingKind; onClose: () => void }) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog ref={dialog} aria-label={t('writing.productionDocuments')}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        onClose();
      }}
      onKeyDown={(event) => { if (event.key === 'Escape') event.stopPropagation(); }}
      className="m-auto h-[min(90dvh,920px)] max-h-none w-[min(96vw,1080px)] max-w-none overflow-hidden rounded-xl border border-line bg-surface text-ink shadow-2xl backdrop:bg-black/60">
      <ProductionWriter initialKind={initialKind} onClose={onClose} printHost={dialog} />
    </dialog>
  );
}

export function ProductionWriting({ initialKind = 'cover' }: { initialKind?: WritingKind }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="mb-2 inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold hover:bg-surface-hover">
        <FileText size={16} aria-hidden="true" /> {t('writing.openDocumentEditor')}
      </button>
      {open && <ProductionWriterDialog initialKind={initialKind} onClose={() => setOpen(false)} />}
    </>
  );
}
