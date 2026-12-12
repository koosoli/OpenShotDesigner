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

const empty: WritingBlock[] = [];
const documentIcons = { cover: PanelsTopLeft, synopsis: AlignLeft, treatment: BookOpen, intent: FileText, notes: NotebookPen };

export function ProductionWriter({ initialKind = 'cover', onClose, printHost }: {
  initialKind?: WritingKind;
  onClose?: () => void;
  printHost?: React.RefObject<HTMLDialogElement | null>;
}) {
  const { project, commitProject, commitCurrentState } = useFloorPlan();
  const { confirm } = useDialogs();
  const [kind, setKind] = useState(initialKind);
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
      const { readWordFile } = await import('../../domain/productionWriting/wordImport');
      const blocks = await readWordFile(file);
      commitProject(previous => {
        if (previous.id !== project.id) return {};
        const documents = previous.productionDocuments;
        const existing = documents?.[kind] ?? [];
        return { productionDocuments: { ...documents, [kind]: [...existing, ...blocks] } };
      }, { label: `Append Word document to ${WRITING_TITLES[kind]}`, domain: 'project' });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Word import failed.');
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
      setError(error instanceof Error ? error.message : 'The document could not be exported.');
    } finally {
      setExporting(false);
    }
  };

  return (
      <div className="writing-desk flex h-full flex-col overflow-y-auto" data-focused={focused}>
        <header className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <PanelTitle icon={<NotebookPen />} title={focused ? WRITING_TITLES[kind] : 'Production documents'} className="mr-auto" />
          {!focused && !isPhoto && <>
            <input ref={wordInput} hidden type="file" accept=".docx" onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void appendWord(file);
            }} />
            <button type="button" disabled={importing} onClick={() => wordInput.current?.click()}
              title={`Append .docx text and tables to ${WRITING_TITLES[kind]}. Images and page layout are not imported.`}
              className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold hover:bg-surface-hover">
              <FileText size={15} />{importing ? 'Importing…' : 'Append Word'}
            </button>
          </>}
          <button type="button" aria-pressed={focused} aria-label="Focus writing"
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold bg-surface-muted hover:bg-surface-hover"
            onClick={() => setFocused(!focused)}>
            <Focus size={15} />{focused ? 'Show tools' : 'Focus'}
          </button>
          <button type="button" disabled={exporting} onClick={() => { setError(''); void exportPdf(false); }}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
            <Download size={15} aria-hidden="true" /> Download PDF
          </button>
          <button type="button" disabled={exporting} onClick={() => { setError(''); void exportPdf(true); }}
            className="inline-flex items-center gap-1.5 rounded-md border border-line px-3 py-2 text-xs font-semibold hover:bg-surface-hover disabled:opacity-50">
            <Printer size={15} aria-hidden="true" /> Print
          </button>
          {onClose && <button type="button" onClick={close} aria-label="Close document editor" className="rounded-md p-2 hover:bg-surface-hover"><X size={18} /></button>}
        </header>
        {error && <p role="alert" className="border-b border-line bg-warn-soft px-4 py-2 text-sm text-ink">{error}</p>}
        <div role="group" aria-label="Dossier document" className="writing-kinds flex gap-1 border-b border-line px-3 py-2">
          {productionWritingKinds.map((doc) => {
            const Icon = documentIcons[doc];
            return (
            <button type="button" key={doc} aria-pressed={kind === doc} onClick={() => { finish(); setKind(doc); setError(''); }}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-surface-hover aria-pressed:bg-accent-soft aria-pressed:text-accent-ink">
              <Icon size={16} />{WRITING_TITLES[doc]}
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
            title: 'Replace the production cover?',
            message: 'Applying this template replaces the current cover. You can undo the change.',
            confirmLabel: 'Replace cover',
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
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog ref={dialog} aria-label="Production documents"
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
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="mb-2 inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold hover:bg-surface-hover">
        <FileText size={16} aria-hidden="true" /> Open document editor
      </button>
      {open && <ProductionWriterDialog initialKind={initialKind} onClose={() => setOpen(false)} />}
    </>
  );
}
