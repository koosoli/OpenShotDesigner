import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Bold, Heading1, Heading2, ImagePlus, Italic, List, ListOrdered, Pilcrow, Table2, Underline } from 'lucide-react';
import { isWritingFont, type WritingFont, type WritingKind, type WritingBlock, WRITING_FONTS, WRITING_TITLES } from '../../domain/productionWriting/document';
import { paintWritingSurface, readWritingSurface } from './writingSurface';
import { useWritingBlocks } from './useWritingBlocks';
import { writingSurfaceStyle } from './WritingReadView';
import type { CoverStyle } from '../../domain/productionWriting/coverPresentation';
import { CoverPaper } from './CoverPaper';
import type { PhotoCoverPageLayout } from './PhotoCoverEditor';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

const tools: Array<{ titleKey: I18nKey; icon: typeof Pilcrow; command: string; value?: string }> = [
  { titleKey: 'writing.tool.paragraph', icon: Pilcrow, command: 'formatBlock', value: 'p' },
  { titleKey: 'writing.tool.heading', icon: Heading1, command: 'formatBlock', value: 'h1' },
  { titleKey: 'writing.tool.subheading', icon: Heading2, command: 'formatBlock', value: 'h2' },
  { titleKey: 'writing.tool.bold', icon: Bold, command: 'bold' },
  { titleKey: 'writing.tool.italic', icon: Italic, command: 'italic' },
  { titleKey: 'writing.tool.underline', icon: Underline, command: 'underline' },
  { titleKey: 'writing.tool.bulletedList', icon: List, command: 'insertUnorderedList' },
  { titleKey: 'writing.tool.numberedList', icon: ListOrdered, command: 'insertOrderedList' },
  { titleKey: 'writing.tool.alignLeft', icon: AlignLeft, command: 'justifyLeft' },
  { titleKey: 'writing.tool.alignCenter', icon: AlignCenter, command: 'justifyCenter' },
  { titleKey: 'writing.tool.alignRight', icon: AlignRight, command: 'justifyRight' },
];

/** Display names for domain writing fonts; stored values stay untouched. */
const FONT_LABEL_KEYS: Record<WritingFont, I18nKey> = {
  sans: 'writing.font.sans',
  serif: 'writing.font.serif',
  mono: 'writing.font.mono',
};

export function WritingEditor({ kind, productionTitle, blocks, font, coverStyle, logo, photoToolbar, coverPicture, photoLayout, onFontChange, onChange, onFinish }: {
  kind: WritingKind;
  productionTitle: string;
  blocks: WritingBlock[];
  font: WritingFont;
  coverStyle?: CoverStyle;
  logo?: string;
  photoToolbar?: ReactNode;
  coverPicture?: ReactNode;
  photoLayout?: PhotoCoverPageLayout;
  onFontChange: (font: WritingFont) => void;
  onChange: (blocks: WritingBlock[]) => void;
  onFinish: () => void;
}) {
  const { t } = useLanguage();
  const surface = useRef<HTMLDivElement>(null);
  const applied = useRef<WritingBlock[] | null>(null);
  const selection = useRef<Range | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    if (!surface.current || blocks === applied.current) return;
    if (coverStyle === 'photo' && applied.current && JSON.stringify(blocks) === JSON.stringify(applied.current)) return;
    paintWritingSurface(surface.current, blocks, kind, true);
    applied.current = blocks;
    selection.current = null;
  }, [blocks, kind, coverStyle]);

  useEffect(() => {
    const rememberSelection = () => {
      const current = document.getSelection();
      if (current?.rangeCount && surface.current?.contains(current.anchorNode) && surface.current.contains(current.focusNode)) {
        selection.current = current.getRangeAt(0).cloneRange();
      }
    };
    document.addEventListener('selectionchange', rememberSelection);
    return () => document.removeEventListener('selectionchange', rememberSelection);
  }, []);

  const changed = () => {
    if (!surface.current) return;
    const next = readWritingSurface(surface.current);
    if (JSON.stringify(next) === JSON.stringify(applied.current)) return;
    applied.current = next;
    onChange(next);
  };
  const embedded = useWritingBlocks(surface, selection, kind, changed);
  const apply = (command: string, value?: string) => {
    const alignment = { justifyLeft: 'left', justifyCenter: 'center', justifyRight: 'right' } as const;
    if (embedded.selected) {
      if (command in alignment) embedded.align(alignment[command as keyof typeof alignment]);
      return;
    }
    surface.current?.focus();
    const current = document.getSelection();
    const range = selection.current;
    if (current && range && surface.current?.contains(range.commonAncestorContainer)) {
      current.removeAllRanges();
      current.addRange(range);
    }
    // Browser editing commands preserve the native selection and undo stack.
    document.execCommand(command, false, value);
    changed();
  };
  const pageBody = <div ref={surface} contentEditable role="textbox" tabIndex={0} aria-multiline="true" spellCheck
    aria-label={WRITING_TITLES[kind]} onInput={changed}
    onBlur={onFinish}
    onClick={(event) => embedded.choose(event.target)}
    onPointerDown={embedded.start} onPointerMove={embedded.move}
    onPointerUp={embedded.finish} onPointerCancel={embedded.finish} onLostPointerCapture={embedded.finish}
    onKeyDown={embedded.key}
    onPaste={(event) => {
      event.preventDefault();
      const image = Array.from(event.clipboardData.files).find((file) => file.type.startsWith('image/'));
      if (image) { void embedded.upload(image); return; }
      document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
      changed();
    }}
    onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); }}
    onDrop={(event) => {
      event.preventDefault();
      const file = Array.from(event.dataTransfer.files).find((item) => item.type.startsWith('image/'));
      if (file) void embedded.upload(file);
    }}
    className={`production-writing-surface outline-none ${coverStyle ? 'min-h-32' : 'min-h-64'}`}
    style={writingSurfaceStyle(kind, font)} />;

  const fitPage = photoLayout?.editingFrame;
  return <>
    {photoToolbar}
    <div role="group" aria-label={t('writing.textFormatting')} className="writing-format flex flex-wrap gap-1 border-b border-line bg-surface px-4 py-2 print:hidden">
      <label className="mr-2 inline-flex items-center gap-2 text-xs font-medium">{t('writing.documentFont')}
        <select value={font} onChange={(event) => {
          if (isWritingFont(event.target.value)) onFontChange(event.target.value);
        }} className="rounded border border-line bg-field px-2 py-1.5">
          {Object.entries(WRITING_FONTS).map(([id]) => <option key={id} value={id}>{t(FONT_LABEL_KEYS[id as WritingFont])}</option>)}
        </select>
      </label>
      {tools.map(({ titleKey, icon: Icon, command, value }) => (
        <button key={titleKey} type="button" aria-label={t(titleKey)} title={t(titleKey)}
          disabled={!!embedded.selected && !command.startsWith('justify')}
          onPointerDown={(event) => event.preventDefault()} onClick={() => apply(command, value)}
          className="rounded-md p-2 text-ink hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-accent">
          <Icon size={17} aria-hidden="true" />
        </button>
      ))}
      <input ref={imageInput} type="file" accept="image/*" aria-label={t('writing.chooseImage')}
        className="hidden" onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void embedded.upload(file);
        }} />
      <button type="button" aria-label={t('writing.insertImage')} disabled={embedded.busy} onClick={() => imageInput.current?.click()}
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:bg-surface-hover disabled:opacity-45">
        <ImagePlus size={16} aria-hidden="true" /> {embedded.busy ? t('writing.addingImage') : t('writing.image')}
      </button>
      <button type="button" aria-label={t('writing.insertTable')} onClick={embedded.addTable}
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:bg-surface-hover">
        <Table2 size={16} aria-hidden="true" /> {t('writing.table')}
      </button>
      {embedded.selected?.kind === 'table' && <>
        <button type="button" onClick={() => embedded.addTableCells('row')} className="rounded px-2 py-1 text-xs hover:bg-surface-hover">{t('writing.addRow')}</button>
        <button type="button" onClick={() => embedded.addTableCells('column')} className="rounded px-2 py-1 text-xs hover:bg-surface-hover">{t('writing.addColumn')}</button>
      </>}
      {embedded.selected && <button type="button" onClick={embedded.remove} className="rounded px-2 py-1 text-xs text-rose-700 hover:bg-surface-hover">
        {t('writing.removeBlock', { kind: t(embedded.selected.kind === 'image' ? 'writing.blockKind.image' : 'writing.blockKind.table') })}
      </button>}
    </div>
    {embedded.error && <p role="alert" className="border-b border-line px-4 py-2 text-sm text-rose-700">{embedded.error}</p>}
    <div className={`writing-paper min-h-0 flex-1 overflow-auto bg-surface-sunken ${fitPage ? 'p-2 [container-type:size]' : 'p-2 sm:p-6'}`}>
      {coverStyle ? <div className="mx-auto max-w-[720px] border border-slate-200 shadow-sm"
        style={fitPage ? { width: 'min(100%, max(170px, calc((100cqh - 2px) * 210 / 297)))' } : undefined}>
        <CoverPaper styleId={coverStyle} font={font} logo={coverStyle === 'photo' ? undefined : logo} picture={coverPicture}
          photoLayout={photoLayout}>{pageBody}</CoverPaper>
      </div> : <div className="mx-auto min-h-[min(1120px,70vh)] max-w-[794px] rounded-sm border border-slate-200 bg-white px-5 py-8 text-slate-900 shadow-sm sm:px-14 sm:py-12">
        <header className="mb-6 border-b border-slate-300 pb-3">
          <div className="break-words text-xl font-bold">{productionTitle}</div>
          <div className="text-sm font-semibold text-slate-600">{WRITING_TITLES[kind]}</div>
        </header>
        {pageBody}
      </div>}
    </div>
  </>;
}
