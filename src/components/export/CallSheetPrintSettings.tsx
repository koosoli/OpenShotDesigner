import type { ProductionDay } from '../../domain/scheduling';
import { useLanguage } from '../../i18n/LanguageContext';

export function CallSheetPrintSettings({ days, selected, onChange }: {
  days: ProductionDay[];
  selected?: string[];
  onChange: (selection: string[] | undefined) => void;
}) {
  const { t } = useLanguage();
  const choices = new Set(selected ?? days.map((day) => day.id));
  const count = days.filter((day) => choices.has(day.id)).length;
  return <fieldset className="space-y-2 rounded-lg border border-line bg-surface-muted p-3 text-xs">
    <legend className="px-1 text-sm font-semibold">{t('export.callSheetDays')}</legend>
    {!days.length ? <p className="text-ink-muted">{t('export.addDayForCallSheet')}</p> : <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-ink-muted">{t('export.selectedOf', { count, total: days.length })}</span>
        <button type="button" onClick={() => onChange(count === days.length ? [] : undefined)}
          className="rounded border border-line px-2 py-1 hover:bg-surface-hover">{count === days.length ? t('export.clearSelection') : t('export.selectAllDays')}</button>
      </div>
      <div className="grid max-h-40 gap-1 overflow-auto">
        {days.map((day) => <label key={day.id} className="flex min-w-0 items-center gap-2 rounded px-1.5 py-1 hover:bg-surface-hover">
          <input type="checkbox" checked={choices.has(day.id)} onChange={(event) => {
            if (event.target.checked) choices.add(day.id);
            else choices.delete(day.id);
            onChange(days.filter((item) => choices.has(item.id)).map((item) => item.id));
          }} />
          <span className="min-w-0 flex-1">{day.name}</span>
          <span className="shrink-0 text-ink-muted">{day.date ?? t('export.undated')}</span>
        </label>)}
      </div>
    </>}
  </fieldset>;
}
