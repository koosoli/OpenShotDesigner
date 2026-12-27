import { MIN_PAGE_SCALE } from '../../domain/printing/pagePlacement';
import type { PrintPageLayoutOverride } from '../../domain/printing/pageLayout';
import { useLanguage } from '../../i18n/LanguageContext';

export function IndividualPageFields({ format = {}, onChange }: {
  format?: PrintPageLayoutOverride;
  onChange: (value: PrintPageLayoutOverride) => void;
}) {
  const { t } = useLanguage();
  const percent = Math.round((format.scale ?? 1) * 100);
  return <fieldset className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface-muted p-3 text-xs">
    <legend className="px-1 text-xs font-semibold">{t('export.thisPage')}</legend>
    <label className="grid gap-1">{t('export.pageOrientation')}
      <select value={format.orientation ?? 'original'} onChange={(event) => {
        const value = event.target.value;
        onChange({ ...format, orientation: value === 'portrait' || value === 'landscape' ? value : undefined });
      }} className="rounded border border-line bg-field px-2 py-1">
        <option value="original">{t('export.original')}</option><option value="portrait">{t('export.portrait')}</option><option value="landscape">{t('export.landscape')}</option>
      </select>
    </label>
    <label className="grid gap-1">{t('export.pageScale')}
      <input key={percent} type="number" defaultValue={percent} min={MIN_PAGE_SCALE * 100} max="100" step="1"
        className="w-24 rounded border border-line bg-field px-2 py-1"
        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
        onBlur={(event) => {
          const value = event.target.valueAsNumber;
          const next = Number.isFinite(value) ? Math.min(100, Math.max(Math.round(MIN_PAGE_SCALE * 100), Math.round(value))) : percent;
          event.target.value = String(next);
          if (percent !== next) onChange({ ...format, scale: next === 100 ? undefined : next / 100 });
        }} />
    </label>
    {(format.orientation || format.scale !== undefined) && <button type="button" onClick={() => onChange({})}
      className="rounded border border-line px-2 py-1 hover:bg-surface-hover">{t('export.resetThisPage')}</button>}
  </fieldset>;
}
