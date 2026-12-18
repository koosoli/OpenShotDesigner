import { MAX_PRINT_TITLE_LENGTH, MAX_STAMP_TEXT_LENGTH, type PageStamp, MAX_START_PAGE, startPrintPage, type BlueprintPresentation, type FolderPresentation, type PageNumberFormat } from '../../domain/printing/presentation';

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
  return <>
    <label className="flex items-center gap-1.5">
      <input type="checkbox" checked={value.showPageNumbers !== false}
        onChange={(event) => onChange({ showPageNumbers: event.target.checked })} /> Page numbers
    </label>
    {value.showPageNumbers !== false && <label className="flex items-center gap-2">Start at page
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
  return <div className="grid gap-2 border-t border-line pt-3">
    <div className="grid grid-cols-2 gap-2">
      <label className="grid gap-1">Orientation
        <select value={format.orientation ?? 'landscape'} className={fieldClass}
          onChange={(event) => onChange({ orientation: event.target.value === 'portrait' ? 'portrait' : 'landscape' })}>
          <option value="landscape">Landscape</option><option value="portrait">Portrait</option>
        </select>
      </label>
      <label className="grid gap-1">Paper size
        <select value={format.paper ?? 'A4'} className={fieldClass}
          onChange={(event) => onChange({ paper: event.target.value as BlueprintPresentation['paper'] })}>
          <option>A4</option><option>A3</option><option>Letter</option>
        </select>
      </label>
    </div>
    <label className="grid gap-1">Drawing size
      <select value={format.fit ?? 'standard'} className={fieldClass}
        onChange={(event) => onChange({ fit: event.target.value === 'full' ? 'full' : 'standard' })}>
        <option value="standard">Standard margins</option><option value="full">Fill more of the page</option>
      </select>
    </label>
    <label className="flex items-center gap-1.5">
      <input type="checkbox" checked={format.showTitle !== false}
        onChange={(event) => onChange({ showTitle: event.target.checked })} /> Show title block
    </label>
    {format.showTitle !== false && <PrintTitleField title={format.title} label="Blueprint title" placeholder="Floor Plan"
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
  const update = (patch: Partial<PageStamp>) => {
    const next = { ...value, ...patch };
    const empty = !next.footerText && !next.watermarkText && !next.logo;
    onChange(empty ? undefined : next);
  };
  return <fieldset className="grid gap-2 border-t border-line pt-2">
    <legend className="font-semibold">Logo, watermark and footer</legend>
    <StampTextField label="Footer text" value={value.footerText} placeholder="Confidential - Acme Films"
      onCommit={(footerText) => update({ footerText })} />
    <StampTextField label="Watermark" value={value.watermarkText} placeholder="DRAFT"
      onCommit={(watermarkText) => update({ watermarkText })} />
    <label className="flex items-center gap-1.5">
      <input type="checkbox" checked={value.logo === true} disabled={!hasLogo}
        onChange={(event) => update({ logo: event.target.checked })} />
      Production logo{hasLogo ? '' : ' (set one in project settings)'}
    </label>
    <label className="flex items-center gap-2">Apply to
      <select value={value.pages ?? 'all'} className={fieldClass}
        onChange={(event) => update({ pages: event.target.value === 'first' ? 'first' : 'all' })}>
        <option value="all">Every page</option><option value="first">First page only</option>
      </select>
    </label>
  </fieldset>;
}

export function FolderFormatFields({ title, value = {}, hasLogo = false, onChange }: {
  title: string; value?: FolderPresentation; hasLogo?: boolean; onChange: (patch: FolderPresentation) => void;
}) {
  return <details className="my-3 rounded-lg border border-line bg-surface text-xs">
    <summary className="cursor-pointer rounded-lg px-3 py-2 font-semibold hover:bg-surface-hover">Folder formatting</summary>
    <div className="grid gap-2 border-t border-line p-3">
      <PrintTitleField title={value.title} label="Folder title" placeholder={title}
        onChange={(next) => onChange({ title: next })} />
      <PageNumberFields value={value} onChange={onChange} />
      <label className="flex items-center gap-1.5">
        <input type="checkbox" checked={value.contents ?? false}
          onChange={(event) => onChange({ contents: event.target.checked })} /> Include table of contents
      </label>
      <PageStampFields value={value.stamp} hasLogo={hasLogo} onChange={(stamp) => onChange({ stamp })} />
    </div>
  </details>;
}
