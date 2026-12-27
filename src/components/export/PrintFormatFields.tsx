import { MAX_PRINT_TITLE_LENGTH, MAX_STAMP_TEXT_LENGTH, type PageStamp, MAX_START_PAGE, startPrintPage, type BlueprintPresentation, type FolderPresentation, type PageNumberFormat } from '../../domain/printing/presentation';
import { useLanguage } from '../../i18n/LanguageContext';

const fieldClass = 'min-w-0 rounded border border-line bg-field px-2 py-1';

function PrintTitleField({ title, placeholder, onChange, label }: {
  title?: string; placeholder: string; label: string; onChange: (value: string | undefined) => void;
}) {
  return <label className="grid gap-1">{label}
    <input key={title ?? ''} defaultValue={title ?? ''} className={fieldClass} placeholder={placeholder}
      maxLength={MAX_PRINT_TITLE_LENGTH} onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }} onBlur={(event) => {
        const next = event.target.value.trim() || undefined;
        if (next !== title) onChange(next);
      }} />
  </label>;
}

function PageNumberFields({ value, onChange }: { value: PageNumberFormat; onChange: (patch: PageNumberFormat) => void }) {
  const { t } = useLanguage();
  return <>
    <label className="flex items-center gap-1.5">
      <input type="checkbox" checked={value.showPageNumbers !== false}
        onChange={(event) => onChange({ showPageNumbers: event.target.checked })} /> {t('export.pageNumbers')}
    </label>
    {value.showPageNumbers !== false && <label className="flex items-center gap-2">{t('export.startAtPage')}
      <input key={value.startPage ?? 1} type="number" defaultValue={value.startPage ?? 1} min={1} max={MAX_START_PAGE}
        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
        onBlur={(event) => {
          const next = startPrintPage(event.target.valueAsNumber);
          event.target.value = String(next);
          if (next !== (value.startPage ?? 1)) onChange({ startPage: next });
        }} className={`${fieldClass} w-20`} />
    </label>}
  </>;
}

export function BlueprintFormatFields({ format = {}, onChange, folderMode }: {
  format?: BlueprintPresentation;
  onChange: (patch: BlueprintPresentation) => void;
  folderMode?: boolean;
}) {
  const { t } = useLanguage();
  return <div className="grid gap-2 border-t border-line pt-3">
    <div className="grid grid-cols-2 gap-2">
      <label className="grid gap-1">{t('export.orientation')}
        <select value={format.orientation ?? 'landscape'} className={fieldClass}
          onChange={(event) => onChange({ orientation: event.target.value === 'portrait' ? 'portrait' : 'landscape' })}>
          <option value="landscape">{t('export.landscape')}</option><option value="portrait">{t('export.portrait')}</option>
        </select>
      </label>
      <label className="grid gap-1">{t('export.paperSize')}
        <select value={format.paper ?? 'A4'} className={fieldClass}
          onChange={(event) => onChange({ paper: event.target.value as BlueprintPresentation['paper'] })}>
          <option>A4</option><option>A3</option><option>Letter</option>
        </select>
      </label>
    </div>
    <label className="grid gap-1">{t('export.drawingSize')}
      <select value={format.fit ?? 'standard'} className={fieldClass}
        onChange={(event) => onChange({ fit: event.target.value === 'full' ? 'full' : 'standard' })}>
        <option value="standard">{t('export.standardMargins')}</option><option value="full">{t('export.fillPage')}</option>
      </select>
    </label>
    <label className="flex items-center gap-1.5">
      <input type="checkbox" checked={format.showTitle !== false}
        onChange={(event) => onChange({ showTitle: event.target.checked })} /> {t('export.showTitleBlock')}
    </label>
    {format.showTitle !== false && <PrintTitleField title={format.title} label={t('export.blueprintTitle')} placeholder={t('shell.export.blueprintTitlePlaceholder')}
      onChange={(title) => onChange({ title })} />}
    {!folderMode && <PageNumberFields value={format} onChange={onChange} />}
  </div>;
}

function StampTextField({ label, value, placeholder, onCommit }: {
  label: string; value?: string; placeholder: string; onCommit: (value: string | undefined) => void;
}) {
  return <label className="grid gap-1">{label}
    <input key={value ?? ''} defaultValue={value ?? ''} className={fieldClass} placeholder={placeholder}
      maxLength={MAX_STAMP_TEXT_LENGTH} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
      onBlur={(event) => {
        const next = event.target.value.trim() || undefined;
        if (next !== value) onCommit(next);
      }} />
  </label>;
}

function PageStampFields({ value = {}, hasLogo, onChange }: {
  value?: PageStamp; hasLogo: boolean; onChange: (stamp: PageStamp | undefined) => void;
}) {
  const { t } = useLanguage();
  const update = (patch: Partial<PageStamp>) => {
    const next = { ...value, ...patch };
    const empty = !next.footerText && !next.watermarkText && !next.logo;
    onChange(empty ? undefined : next);
  };
  return <fieldset className="grid gap-2 border-t border-line pt-2">
    <legend className="font-semibold">{t('export.stampLegend')}</legend>
    <StampTextField label={t('export.footerText')} value={value.footerText} placeholder={t('shell.export.footerPlaceholder')}
      onCommit={(footerText) => update({ footerText })} />
    <StampTextField label={t('export.watermark')} value={value.watermarkText} placeholder={t('shell.export.watermarkPlaceholder')}
      onCommit={(watermarkText) => update({ watermarkText })} />
    <label className="flex items-center gap-1.5">
      <input type="checkbox" checked={value.logo === true} disabled={!hasLogo}
        onChange={(event) => update({ logo: event.target.checked })} />
      {t('export.productionLogo')}{hasLogo ? '' : t('export.logoHint')}
    </label>
    <label className="flex items-center gap-2">{t('export.applyTo')}
      <select value={value.pages ?? 'all'} className={fieldClass}
        onChange={(event) => update({ pages: event.target.value === 'first' ? 'first' : 'all' })}>
        <option value="all">{t('export.everyPage')}</option><option value="first">{t('export.firstPageOnly')}</option>
      </select>
    </label>
  </fieldset>;
}

export function FolderFormatFields({ title, value = {}, hasLogo = false, onChange }: {
  title: string; value?: FolderPresentation; hasLogo?: boolean; onChange: (patch: FolderPresentation) => void;
}) {
  const { t } = useLanguage();
  return <details className="my-3 rounded-lg border border-line bg-surface text-xs">
    <summary className="cursor-pointer rounded-lg px-3 py-2 font-semibold hover:bg-surface-hover">{t('export.folderFormatting')}</summary>
    <div className="grid gap-2 border-t border-line p-3">
      <PrintTitleField title={value.title} label={t('export.folderTitle')} placeholder={title}
        onChange={(next) => onChange({ title: next })} />
      <PageNumberFields value={value} onChange={onChange} />
      <label className="flex items-center gap-1.5">
        <input type="checkbox" checked={value.contents ?? false}
          onChange={(event) => onChange({ contents: event.target.checked })} /> {t('export.includeContents')}
      </label>
      <PageStampFields value={value.stamp} hasLogo={hasLogo} onChange={(stamp) => onChange({ stamp })} />
    </div>
  </details>;
}
