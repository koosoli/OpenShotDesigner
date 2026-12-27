import React, { useMemo } from 'react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { groupPeopleByDepartment } from '../../domain/people';
import { useProductionNeeds } from './useProductionNeeds';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';
import { catalogNameByEnglish } from '../../i18n/catalogDisplay';
import { equipmentCategoryText } from './displayText';

interface DayNeedsViewProps {
  isLight: boolean;
}

/** "23 Aug" from an ISO day; the string itself when it is not one. */
const shortDate = (iso: string, lang: string): string => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const locale = lang === 'zh' ? 'zh-CN' : lang === 'de' ? 'de-DE' : 'en-GB';
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
};

/**
 * Who and what has to be available on which day — one grid for people, one
 * for gear, a column per production day. The production manager's morning
 * question, answered from the schedule rather than from memory.
 */
export const DayNeedsView: React.FC<DayNeedsViewProps> = ({ isLight: _isLight }) => {
  const { t, lang } = useLanguage();
  const { project } = useFloorPlan();
  const { setActiveRightTab } = useWorkspaceUI();
  const { needs, shootDays } = useProductionNeeds();
  const people = useMemo(() => project.people ?? [], [project.people]);
  const mutedCls = 'text-ink-muted';
  const cardCls = `rounded-xl border overflow-hidden border-line bg-surface`;
  const headCls = `sticky top-0 z-10 text-[10px] uppercase font-bold bg-surface-sunken text-ink-muted`;
  const rowBorder = 'border-line';

  const cast = people.filter((person) => person.kind === 'cast' || person.kind === 'talent');
  const crewGroups = groupPeopleByDepartment(people.filter((person) => person.kind === 'crew'));
  const personNeeded = (personId: string, dayIndex: number): boolean => {
    const day = needs[dayIndex];
    return day.castPersonIds.includes(personId) || day.crewPersonIds.includes(personId);
  };
  const gear = useMemo(() => {
    const byKey = new Map<string, { key: string; label: string; category: string; perDay: number[] }>();
    needs.forEach((day, index) => {
      for (const item of day.equipment) {
        const row = byKey.get(item.key) ?? { key: item.key, label: item.label, category: item.category, perDay: needs.map(() => 0) };
        row.perDay[index] = item.quantity;
        byKey.set(item.key, row);
      }
    });
    return [...byKey.values()].sort((a, b) => a.category.localeCompare(b.category) || a.label.localeCompare(b.label));
  }, [needs]);

  if (needs.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center">
        <div className="max-w-sm space-y-2">
          <p className="text-sm font-bold">{t('budget.noProductionDays')}</p>
          <p className={`text-xs ${mutedCls}`}>{t('budget.noProductionDaysHint')}</p>
          <button onClick={() => setActiveRightTab('schedule')} className="px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-500 text-white text-xs font-bold">{t('overview.openSchedule')}</button>
        </div>
      </div>
    );
  }

  const dayHeader = (
    <tr>
      <th className={`${headCls} text-left px-2 py-1.5 min-w-[160px]`}>&nbsp;</th>
      {needs.map((day) => (
        <th key={day.dayId} className={`${headCls} px-1.5 py-1.5 text-center min-w-[64px] align-top`} title={t('budget.dayHeaderTitle', { name: day.dayName, kind: t(`budget.dayKind.${day.kind}` as I18nKey), scenes: day.sceneNumbers.join(', ') || '—' })}>
          <div className="truncate max-w-[90px]">{day.dayName}</div>
          <div className="font-mono font-normal normal-case">{day.date ? shortDate(day.date, lang) : '—'}</div>
          {day.kind !== 'shoot' && <div className="font-normal normal-case text-amber-600">{t(`budget.dayKind.${day.kind}` as I18nKey)}</div>}
        </th>
      ))}
    </tr>
  );
  const dot = (key: string, on: boolean, label?: string) => (
    <td key={key} className={`px-1.5 py-1 text-center ${on ? '' : 'opacity-20'}`} aria-label={on ? t('budget.needed') : t('budget.notNeeded')}>
      {on ? <span className="inline-block min-w-[18px] px-1 rounded bg-emerald-500 text-white text-[10px] font-black">{label ?? '●'}</span> : '·'}
    </td>
  );

  return (
    <div className="flex-1 overflow-auto custom-scrollbar p-4 space-y-4">
      <p className={`text-[10px] ${mutedCls}`}>
        {t(shootDays === 1 ? 'budget.shootingDayOne' : 'budget.shootingDaysMany', { count: shootDays })}.{t('budget.dayNeedsIntro')}
      </p>

      {/* Per-day summary cards: the at-a-glance version. */}
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {needs.map((day) => (
          <section key={day.dayId} className={`${cardCls} p-3 text-xs space-y-1`}>
            <div className="flex items-baseline justify-between gap-2">
              <b className="truncate">{day.dayName}</b>
              <span className={`font-mono text-[10px] ${mutedCls}`}>{day.date ? shortDate(day.date, lang) : t('budget.undated')} · {t(`budget.dayKind.${day.kind}` as I18nKey)}</span>
            </div>
            <div><span className={mutedCls}>{t('budget.scenesLabel')}</span>{day.sceneNumbers.length ? day.sceneNumbers.join(', ') : '—'}</div>
            <div><span className={mutedCls}>{t('budget.castCountLabel', { count: day.castPersonIds.length })}</span>{day.castPersonIds.map((id) => people.find((p) => p.id === id)?.displayName ?? '?').join(', ') || '—'}</div>
            <div><span className={mutedCls}>{t('budget.crewLabel')}</span>{day.crewPersonIds.length}</div>
            <div><span className={mutedCls}>{t('budget.gearCountLabel', { count: day.equipment.length })}</span>{day.equipment.slice(0, 6).map((item) => `${item.quantity > 1 ? `${item.quantity}× ` : ''}${catalogNameByEnglish(t, lang, item.label)}`).join(', ')}{day.equipment.length > 6 ? t('budget.plusMore', { count: day.equipment.length - 6 }) : ''}{day.equipment.length === 0 ? '—' : ''}</div>
          </section>
        ))}
      </div>

      <section className={cardCls}>
        <h3 className={`px-3 py-2 text-[10px] font-black uppercase tracking-wider ${mutedCls}`}>{t('budget.peopleByDays')}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>{dayHeader}</thead>
            <tbody>
              {cast.length > 0 && <tr><td colSpan={needs.length + 1} className={`px-2 py-1 text-[10px] font-black uppercase bg-warn-soft text-warn`}>{t('budget.cast')}</td></tr>}
              {cast.map((person) => (
                <tr key={person.id} className={`border-t ${rowBorder}`}>
                  <td className="px-2 py-1 truncate"><b>{person.displayName}</b>{person.role && <span className={`ml-1 ${mutedCls}`}>{person.role}</span>}</td>
                  {needs.map((day, index) => dot(day.dayId, personNeeded(person.id, index)))}
                </tr>
              ))}
              {crewGroups.map((group) => (
                <React.Fragment key={group.department}>
                  <tr><td colSpan={needs.length + 1} className={`px-2 py-1 text-[10px] font-black uppercase bg-surface-sunken text-ink-muted`}>{group.department}</td></tr>
                  {group.people.map((person) => (
                    <tr key={person.id} className={`border-t ${rowBorder}`}>
                      <td className="px-2 py-1 truncate"><b>{person.displayName}</b>{person.role && <span className={`ml-1 ${mutedCls}`}>{person.role}</span>}</td>
                      {needs.map((day, index) => dot(day.dayId, personNeeded(person.id, index)))}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
              {people.length === 0 && <tr><td colSpan={needs.length + 1} className={`px-2 py-3 text-center ${mutedCls}`}>{t('budget.noCrewOrCast')}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className={cardCls}>
        <h3 className={`px-3 py-2 text-[10px] font-black uppercase tracking-wider ${mutedCls}`}>{t('budget.equipmentByDays')}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>{dayHeader}</thead>
            <tbody>
              {gear.map((item) => (
                <tr key={item.key} className={`border-t ${rowBorder}`}>
                  <td className="px-2 py-1 truncate"><b>{catalogNameByEnglish(t, lang, item.label)}</b><span className={`ml-1 ${mutedCls}`}>{equipmentCategoryText(t, lang, item.category)}</span></td>
                  {item.perDay.map((quantity, index) => dot(needs[index].dayId, quantity > 0, quantity > 1 ? `×${quantity}` : undefined))}
                </tr>
              ))}
              {gear.length === 0 && <tr><td colSpan={needs.length + 1} className={`px-2 py-3 text-center ${mutedCls}`}>{t('budget.noGearScheduled')}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
