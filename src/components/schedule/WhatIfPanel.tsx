import React from 'react';
import { ArrowRight } from 'lucide-react';
import { formatMinutes } from '../../domain/reports';
import { formatPageEighths } from '../../domain/reports';
import type { ScheduleWhatIf } from '../../domain/reports';
import { useLanguage } from '../../i18n/LanguageContext';

/**
 * Shown while a strip is dragged over a day: what dropping it there would do
 * to the two days' pages and time, and to the cast's paid and hold days.
 */
export const WhatIfPanel: React.FC<{ whatIf: ScheduleWhatIf }> = ({ whatIf }) => {
  const { t } = useLanguage();
  return (
  <div
    role="status"
    aria-live="polite"
    className="absolute bottom-3 right-3 z-30 w-72 rounded-xl border border-line bg-surface text-ink shadow-2xl p-3 text-[11px] pointer-events-none"
  >
    <div className="text-[10px] font-bold uppercase tracking-wider text-ink-muted mb-1.5">{t('schedule.ifYouDropItHere')}</div>
    <ul className="space-y-1">
      {whatIf.days.map((day) => (
        <li key={day.dayId} className="flex items-center gap-1.5">
          <span className="font-semibold min-w-0 truncate flex-1">{day.dayName}</span>
          <span className="font-mono">{formatPageEighths(day.pagesBefore)}</span>
          <ArrowRight className="w-3 h-3 text-ink-subtle" />
          <span className="font-mono font-bold">{t('schedule.pagesPg', { pages: formatPageEighths(day.pagesAfter) })}</span>
          <span className="font-mono text-ink-muted">{formatMinutes(day.minutesAfter)}</span>
        </li>
      ))}
    </ul>
    <div className={`mt-2 pt-2 border-t border-line font-semibold ${whatIf.paidDaysDelta > 0 ? 'text-rose-500' : whatIf.paidDaysDelta < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink-muted'}`}>
      {whatIf.paidDaysDelta === 0
        ? t('schedule.noChangeToPaidCastDays')
        : t('schedule.deltaPaidCastDays', { delta: `${whatIf.paidDaysDelta > 0 ? '+' : ''}${whatIf.paidDaysDelta}` })}
    </div>
    {whatIf.performers.length > 0 && (
      <ul className="mt-1 space-y-0.5 text-ink-soft">
        {whatIf.performers.slice(0, 5).map((performer) => (
          <li key={performer.name} className="flex justify-between gap-2">
            <span className="truncate">{performer.name}</span>
            <span className="font-mono shrink-0">
              {t('schedule.beforeAfterDays', { before: performer.paidBefore, after: performer.paidAfter })}{performer.holdAfter !== performer.holdBefore ? t('schedule.holdsBeforeAfter', { before: performer.holdBefore, after: performer.holdAfter }) : ''}
            </span>
          </li>
        ))}
      </ul>
    )}
  </div>
  );
};
