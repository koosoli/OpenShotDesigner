import React, { useMemo, useState } from 'react';
import { printPdfBytes } from '../../utils/printPdf';
import { EmptyState } from '../common/EmptyState';
import { TimeSheetIcon } from '../icons/ProductionIcons';
import { AlertTriangle, Plus, Printer, Trash2, UserPlus } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import {
  DOOD_STATUS_META,
  deriveDood,
  exhibitGTotals,
  exhibitGWarnings,
  formatMinutes,
  resolveDayLocations,
  resolveExhibitGLimits,
  seedExhibitGEntries,
} from '../../domain/reports';
import type { ExhibitGLimits, ExhibitGStatus, PerformerTimeEntry, PerformerTimeReport } from '../../domain/reports';
import type { ProductionDay } from '../../domain/scheduling';
import { createId } from '../../domain/ids';
import { updatePerformerTimeReportCommand } from '../../domain/commands';
import { bytesToBlob, downloadBlob } from '../../utils/download';
import { PdfExportButton } from '../common/PdfExportButton';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';
import { DOOD_STATUS_TITLE_KEYS, exhibitWarningDisplay } from './displayLabels';

interface PerformerTimeReportViewProps {
  days: ProductionDay[];
  isLight: boolean;
}

/** Editable rule limits, shown in hours. */
const LIMIT_FIELDS: Array<{ key: keyof ExhibitGLimits; labelKey: I18nKey; labelEn: string }> = [
  { key: 'mealDueAfterMinutes', labelKey: 'schedule.mealDueAfter', labelEn: 'Meal due after' },
  { key: 'minMealMinutes', labelKey: 'schedule.shortestMeal', labelEn: 'Shortest meal' },
  { key: 'restMinutes', labelKey: 'schedule.restBetweenDays', labelEn: 'Rest between days' },
  { key: 'straightTimeMinutes', labelKey: 'schedule.dayPerformerStraightTime', labelEn: 'Day performer straight time' },
  { key: 'weeklyStraightTimeMinutes', labelKey: 'schedule.weeklyPerformerStraightTime', labelEn: 'Weekly performer straight time' },
  { key: 'minorMaxWorkMinutes', labelKey: 'schedule.minorMaximumDay', labelEn: 'Minor maximum day' },
];

const STATUSES: ExhibitGStatus[] = ['W', 'SW', 'WF', 'SWF', 'WD', 'PW', 'H', 'T', 'R', 'F'];

/** Exhibit G status codes to the DOOD status whose title explains them. */
const STATUS_TITLE_KEYS: Record<ExhibitGStatus, I18nKey> = {
  W: DOOD_STATUS_TITLE_KEYS.work,
  SW: DOOD_STATUS_TITLE_KEYS.start,
  WF: DOOD_STATUS_TITLE_KEYS.finish,
  SWF: DOOD_STATUS_TITLE_KEYS.start_finish,
  WD: DOOD_STATUS_TITLE_KEYS.drop,
  PW: DOOD_STATUS_TITLE_KEYS.pickup,
  H: DOOD_STATUS_TITLE_KEYS.hold,
  T: DOOD_STATUS_TITLE_KEYS.travel,
  R: DOOD_STATUS_TITLE_KEYS.rehearsal,
  F: DOOD_STATUS_TITLE_KEYS.fitting,
};

/** The time columns, in the order they are printed on the union form. */
const TIME_COLUMNS: Array<{ key: keyof PerformerTimeEntry & string; labelKey: I18nKey; groupKey: I18nKey }> = [
  { key: 'reportMakeup', labelKey: 'schedule.makeUpWard', groupKey: 'schedule.reportGroup' },
  { key: 'reportOnSet', labelKey: 'schedule.onSet', groupKey: 'schedule.reportGroup' },
  { key: 'meal1Out', labelKey: 'schedule.out', groupKey: 'schedule.1stMeal' },
  { key: 'meal1In', labelKey: 'schedule.in', groupKey: 'schedule.1stMeal' },
  { key: 'meal2Out', labelKey: 'schedule.out', groupKey: 'schedule.2ndMeal' },
  { key: 'meal2In', labelKey: 'schedule.in', groupKey: 'schedule.2ndMeal' },
  { key: 'dismissOnSet', labelKey: 'schedule.onSet', groupKey: 'schedule.dismiss' },
  { key: 'dismissMakeup', labelKey: 'schedule.makeUpWard', groupKey: 'schedule.dismiss' },
  { key: 'travelOutLeave', labelKey: 'schedule.leave', groupKey: 'schedule.travelTo' },
  { key: 'travelOutArrive', labelKey: 'schedule.arrive', groupKey: 'schedule.travelTo' },
  { key: 'travelBackLeave', labelKey: 'schedule.leave', groupKey: 'schedule.travelBack' },
  { key: 'travelBackArrive', labelKey: 'schedule.arrive', groupKey: 'schedule.travelBack' },
];


const isoDayNumber = (date?: string): number | undefined =>
  date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? Math.round(Date.parse(`${date}T00:00:00Z`) / 86400000) : undefined;

/**
 * SAG-AFTRA Exhibit G — the performers production time report — for one
 * shooting day. Rows are seeded from the day-out-of-days and the call sheet's
 * individual calls; everything after that is what the 2nd AD records on set.
 */
export const PerformerTimeReportView: React.FC<PerformerTimeReportViewProps> = ({ days, isLight: _isLight }) => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const [dayId, setDayId] = useState<string | null>(days[0]?.id ?? null);
  const day = days.find((candidate) => candidate.id === dayId) ?? days[0];
  const reports = useMemo(() => project.performerTimeReports ?? [], [project.performerTimeReports]);
  const report: PerformerTimeReport | undefined = day ? reports.find((entry) => entry.dayId === day.id) : undefined;

  // Who works today, from the DOOD (status code + cast number + performer).
  const working = useMemo(() => {
    if (!day) return [];
    const scenes = project.scriptScenes ?? [];
    const dood = deriveDood({
      days,
      blocks: project.scheduleBlocks ?? [],
      characters: project.characters ?? [],
      castAssignments: project.castAssignments,
      people: project.people,
      castSources: { scriptScenes: scenes, setups: project.setups, castAssignments: project.castAssignments },
      overrides: project.doodOverrides,
      dropAfterDays: project.doodDropAfterDays,
    });
    const calls = new Map((day.callSheet?.personCalls ?? []).map((call) => [call.personId, call.time] as const));
    return dood.rows.flatMap((row) => {
      const cell = row.cells.find((candidate) => candidate.dayId === day.id);
      if (!cell || cell.status === 'off') return [];
      const assignment = project.castAssignments?.find((candidate) => candidate.characterId === row.characterId);
      return [{
        personId: assignment?.personId,
        characterId: row.characterId,
        name: row.displayName,
        role: row.roleName,
        castNumber: row.castNumber,
        status: DOOD_STATUS_META[cell.status].code as ExhibitGStatus,
        callTime: (assignment && calls.get(assignment.personId)) || day.crewCall,
      }];
    });
  }, [day, days, project.scriptScenes, project.setups, project.scheduleBlocks, project.characters, project.castAssignments, project.people, project.doodOverrides, project.doodDropAfterDays]);

  // The performer's previous sheet, for the rest-period check.
  const previous = useMemo(() => {
    if (!day) return undefined;
    const index = days.findIndex((candidate) => candidate.id === day.id);
    for (let i = index - 1; i >= 0; i -= 1) {
      const sheet = reports.find((entry) => entry.dayId === days[i].id);
      if (!sheet) continue;
      const a = isoDayNumber(days[i].date);
      const b = isoDayNumber(day.date);
      return { report: sheet, daysBetween: a !== undefined && b !== undefined ? b - a : index - i };
    }
    return undefined;
  }, [day, days, reports]);

  const warnings = useMemo(() => (report ? exhibitGWarnings(report, previous) : []), [report, previous]);

  const writeReport = (update: (current: PerformerTimeReport) => PerformerTimeReport, description?: string) => {
    if (!day) return;
    runCommand(updatePerformerTimeReportCommand, { dayId: day.id, update, description }, { domain: 'schedule' });
  };

  const patchEntry = (entryId: string, updates: Partial<PerformerTimeEntry>) =>
    writeReport((current) => ({
      ...current,
      entries: current.entries.map((entry) => (entry.id === entryId ? { ...entry, ...updates } : entry)),
    }));

  const seed = () => writeReport((current) => ({ ...current, entries: seedExhibitGEntries({ performers: working, existing: current.entries }) }), `Add scheduled performers to the ${day?.name ?? 'day'} time report`);
  const addRow = () => writeReport((current) => ({ ...current, entries: [...current.entries, { id: createId('exg'), name: '' }] }));
  const removeRow = (entryId: string) => writeReport((current) => ({ ...current, entries: current.entries.filter((entry) => entry.id !== entryId) }));

  const exportPdf = async (mode: 'download' | 'print' = 'download') => {
    if (!day || !report) return;
    const [{ createExhibitGFormPdf }, { buildPdfFilename }] = await Promise.all([
      import('../../utils/pdf/exhibitGFormPdf'),
      import('../../utils/pdf/filenames'),
    ]);
    const dayIndex = days.findIndex((candidate) => candidate.id === day.id);
    const dayLocation = resolveDayLocations(day.scheduleBlockIds, project.scheduleBlocks ?? [], {
      locations: project.locations,
      scriptScenes: project.scriptScenes,
      setups: project.setups,
    }).map((location) => location.name).filter(Boolean).join(' / ');
    const bytes = await createExhibitGFormPdf({
      productionTitle: project.title || 'Production',
      ...(project.productionCompany ? { productionCompany: project.productionCompany } : {}),
      dayName: day.name,
      ...(day.date ? { date: day.date } : {}),
      dayOfTotal: `Day ${dayIndex + 1} of ${days.length}`,
      ...(day.crewCall ? { crewCall: day.crewCall } : {}),
      ...(dayLocation ? { location: dayLocation } : {}),
      report,
      ...(previous ? { previous } : {}),
    });
    if (mode === 'print') {
      printPdfBytes(bytes);
      return;
    }
    downloadBlob(bytesToBlob(bytes, 'application/pdf'), buildPdfFilename({ production: project.title, document: 'exhibit-g', qualifier: day.name, ...(day.date ? { date: day.date } : {}) }));
  };


  const muted = 'text-ink-muted';
  const border = 'border-line';
  const input = `rounded border px-1 py-0.5 text-[11px] bg-field border-line-strong text-ink`;
  const button = `px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 border-line-strong hover:bg-surface-hover`;
  const warningsByEntry = new Map<string, string[]>();
  for (const warning of warnings) warningsByEntry.set(warning.entryId, [...(warningsByEntry.get(warning.entryId) ?? []), exhibitWarningDisplay(t, warning.message)]);

  if (days.length === 0) {
    return (
      <div className="p-4">
        <EmptyState icon={<TimeSheetIcon className="w-5 h-5" />} title={t('schedule.noShootingDaysYet')}>
          {t('schedule.thePerformersProductionTimeReportSAGAFTRA')}
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto custom-scrollbar p-3 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <div>
          <h3 className="text-sm font-bold">{t('schedule.performersProductionTimeReport')}</h3>
          <p className={`text-[11px] ${muted}`}>{t('schedule.sagAFTRAExhibitGTimesAre24')}</p>
        </div>
        <select
          value={day?.id ?? ''}
          onChange={(event) => setDayId(event.target.value)}
          aria-label={t('schedule.shootingDay')}
          className={`${input} !text-xs !py-1 ml-auto`}
        >
          {days.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>{candidate.name}{candidate.date ? ` · ${candidate.date}` : ''}</option>
          ))}
        </select>
        <button type="button" onClick={seed} disabled={working.length === 0} className={button} title={t('schedule.addEveryPerformerTheScheduleHasWorking')}>
          <UserPlus className="w-3.5 h-3.5" /> {t('schedule.fromScheduleCount', { count: working.length })}
        </button>
        <button type="button" onClick={addRow} className={button}>
          <Plus className="w-3.5 h-3.5" /> {t('schedule.row')}
        </button>
        <button type="button" onClick={() => { void exportPdf('print'); }} disabled={!report?.entries.length} className={button}>
          <Printer className="w-3.5 h-3.5" /> {t('script.print')}
        </button>
        <PdfExportButton onClick={() => { void exportPdf(); }} disabled={!report?.entries.length} title={t('schedule.downloadThisTimeReportAsAPDF')} />
      </div>

      {!report || report.entries.length === 0 ? (
        <EmptyState
          icon={<TimeSheetIcon className="w-5 h-5" />}
          title={t('schedule.noPerformersOnThisSheetYet')}
          action={working.length ? { label: t('schedule.addTheCountPerformersWorkingToday', { count: working.length }), onClick: seed, icon: <UserPlus className="w-3.5 h-3.5" /> } : undefined}
        >
          {t('schedule.recordMakeUpAndSetCallsMeals', { day: day?.name ?? t('schedule.thisDay') })}
        </EmptyState>
      ) : (
        <div className={`overflow-x-auto rounded-xl border ${border}`}>
          <table className="text-[11px] border-collapse min-w-full">
            <thead className="bg-surface-sunken">
              <tr className={`text-[10px] uppercase tracking-wider ${muted}`}>
                <th className="px-1.5 py-1 text-left" rowSpan={2}>#</th>
                <th className="px-1.5 py-1 text-left" rowSpan={2}>{t('schedule.performer')}</th>
                <th className="px-1.5 py-1" rowSpan={2}>{t('schedule.status')}</th>
                {[...new Set(TIME_COLUMNS.map((column) => column.groupKey))].map((group) => (
                  <th key={group} className={`px-1.5 py-1 border-l ${border}`} colSpan={TIME_COLUMNS.filter((column) => column.groupKey === group).length}>{t(group)}</th>
                ))}
                <th className={`px-1.5 py-1 border-l ${border}`} rowSpan={2} title={t('schedule.workedTimeFirstCallToLastDismissal')}>{t('schedule.worked')}</th>
                <th className="px-1.5 py-1" rowSpan={2} title={t('schedule.mealPenaltyPeriods')}>MP</th>
                <th className="px-1.5 py-1" rowSpan={2}>{t('schedule.outfits')}</th>
                <th className="px-1.5 py-1" rowSpan={2}>{t('schedule.adj')}</th>
                <th className="px-1.5 py-1" rowSpan={2}>{t('schedule.initials')}</th>
                <th rowSpan={2} />
              </tr>
              <tr className={`text-[10px] ${muted}`}>
                {TIME_COLUMNS.map((column, index) => (
                  <th key={column.key} className={`px-1 py-0.5 font-medium ${index === 0 || TIME_COLUMNS[index - 1].groupKey !== column.groupKey ? `border-l ${border}` : ''}`}>{t(column.labelKey)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.entries.map((entry) => {
                const totals = exhibitGTotals(entry, report.limits);
                const rowWarnings = warningsByEntry.get(entry.id);
                return (
                  <tr key={entry.id} className={`border-t ${border}`}>
                    <td className="px-1 py-1">
                      <input value={entry.castNumber ?? ''} onChange={(e) => patchEntry(entry.id, { castNumber: e.target.value ? Number(e.target.value) || undefined : undefined })} aria-label={t('schedule.castNumber')} className={`${input} w-9 text-center font-mono`} />
                    </td>
                    <td className="px-1 py-1 whitespace-nowrap">
                      <input value={entry.name} onChange={(e) => patchEntry(entry.id, { name: e.target.value })} placeholder={t('schedule.name')} aria-label={t('schedule.performer')} className={`${input} w-32 font-semibold`} />
                      <div className={`flex items-center gap-2 mt-0.5 ${muted}`}>
                        {entry.role && <span className="truncate max-w-[8rem]">{entry.role}</span>}
                        <label className="flex items-center gap-0.5"><input type="checkbox" checked={!!entry.minor} onChange={(e) => patchEntry(entry.id, { minor: e.target.checked || undefined })} />{t('schedule.minor')}</label>
                        <label className="flex items-center gap-0.5"><input type="checkbox" checked={!!entry.stunt} onChange={(e) => patchEntry(entry.id, { stunt: e.target.checked || undefined })} />{t('schedule.stunt')}</label>
                        <select
                          value={entry.contract ?? 'day'}
                          onChange={(e) => patchEntry(entry.id, { contract: e.target.value === 'weekly' ? 'weekly' : undefined })}
                          aria-label={t('schedule.contract')}
                          title={t('schedule.dayOrWeeklyPerformerWeeklyOvertimeStarts')}
                          className="bg-transparent text-[10px]"
                        >
                          <option value="day">{t('schedule.contractDay')}</option>
                          <option value="weekly">{t('schedule.contractWeekly')}</option>
                        </select>
                      </div>
                    </td>
                    <td className="px-1 py-1">
                      <select value={entry.status ?? ''} onChange={(e) => patchEntry(entry.id, { status: (e.target.value || undefined) as ExhibitGStatus | undefined })} aria-label={t('schedule.workStatus')} className={`${input} font-mono`}>
                        <option value="">—</option>
                        {STATUSES.map((status) => <option key={status} value={status} title={t(STATUS_TITLE_KEYS[status])}>{status}</option>)}
                      </select>
                    </td>
                    {TIME_COLUMNS.map((column, index) => (
                      <td key={column.key} className={`px-0.5 py-1 ${index === 0 || TIME_COLUMNS[index - 1].groupKey !== column.groupKey ? `border-l ${border}` : ''}`}>
                        <input
                          value={(entry[column.key] as string | undefined) ?? ''}
                          onChange={(e) => patchEntry(entry.id, { [column.key]: e.target.value.trim() || undefined })}
                          placeholder="--:--"
                          inputMode="numeric"
                          aria-label={t('schedule.groupLabel', { group: t(column.groupKey), label: t(column.labelKey) })}
                          className={`${input} w-[3.6rem] text-center font-mono`}
                        />
                      </td>
                    ))}
                    <td className={`px-1.5 py-1 font-mono text-right border-l ${border}`}>
                      {formatMinutes(totals.workedMinutes)}
                      {totals.overtimeMinutes ? <div className="text-warn">+{formatMinutes(totals.overtimeMinutes)} OT</div> : null}
                    </td>
                    <td className={`px-1.5 py-1 font-mono text-center ${totals.mealPenalties ? 'text-rose-500 font-bold' : ''}`}>{totals.mealPenalties || ''}</td>
                    <td className="px-1 py-1">
                      <input value={entry.outfits ?? ''} onChange={(e) => patchEntry(entry.id, { outfits: e.target.value ? Number(e.target.value) || undefined : undefined })} aria-label={t('schedule.outfits')} className={`${input} w-10 text-center`} />
                    </td>
                    <td className="px-1 py-1">
                      <input value={entry.adjustment ?? ''} onChange={(e) => patchEntry(entry.id, { adjustment: e.target.value || undefined })} aria-label={t('schedule.adjustment')} className={`${input} w-20`} />
                    </td>
                    <td className="px-1 py-1">
                      <input value={entry.initials ?? ''} onChange={(e) => patchEntry(entry.id, { initials: e.target.value || undefined })} aria-label={t('schedule.initials')} className={`${input} w-12 text-center`} />
                    </td>
                    <td className="px-1 py-1 whitespace-nowrap">
                      {rowWarnings && (
                        <span role="img" title={rowWarnings.join('\n')} className="inline-flex text-warn mr-1" aria-label={rowWarnings.join('. ')}>
                          <AlertTriangle className="w-3.5 h-3.5" />
                        </span>
                      )}
                      <button type="button" onClick={() => removeRow(entry.id)} aria-label={t('schedule.removeName', { name: entry.name || t('schedule.row2') })} title={t('schedule.removeRow')} className="text-slate-400 hover:text-rose-500">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {warnings.length > 0 && (
        <ul className={`rounded-xl border p-3 space-y-1 text-[11px] border-amber-200 dark:border-amber-800/60 bg-warn-soft text-warn`}>
          {warnings.map((warning, index) => (
            <li key={`${warning.entryId}-${index}`} className="flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" /> {exhibitWarningDisplay(t, warning.message)}
            </li>
          ))}
        </ul>
      )}

      {report && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className={`text-[11px] font-medium ${muted}`}>{t('schedule.preparedBy')}</span>
            <input value={report.preparedBy ?? ''} onChange={(e) => writeReport((current) => ({ ...current, preparedBy: e.target.value || undefined }))} className={`${input} !text-xs !py-1.5`} placeholder={t('scheduleScript.exhibit.preparedByPlaceholder')} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={`text-[11px] font-medium ${muted}`}>{t('script.notes')}</span>
            <input value={report.notes ?? ''} onChange={(e) => writeReport((current) => ({ ...current, notes: e.target.value || undefined }))} className={`${input} !text-xs !py-1.5`} placeholder={t('schedule.waiversInjuriesNDB')} />
          </label>
        </div>
      )}
      {report && (
        <details className="rounded-xl border border-line p-3">
          <summary className="text-[11px] font-semibold cursor-pointer">{t('schedule.ruleLimitsForThisSheet')}</summary>
          <p className={`text-[10px] mt-1 ${muted}`}>{t('schedule.setTheseToMatchYourAgreementHours')}</p>
          <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {LIMIT_FIELDS.map((field) => (
              <label key={field.key} className="flex flex-col gap-1">
                <span className={`text-[10px] ${muted}`}>{t(field.labelKey)}</span>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  value={(resolveExhibitGLimits(report.limits)[field.key] / 60).toString()}
                  onChange={(e) => {
                    const hours = Number(e.target.value);
                    if (!Number.isFinite(hours) || hours <= 0) return;
                    writeReport((current) => ({ ...current, limits: { ...(current.limits ?? {}), [field.key]: Math.round(hours * 60) } }), `Set ${field.labelEn.toLowerCase()} to ${hours} h`);
                  }}
                  className={`${input} !text-xs !py-1.5`}
                />
              </label>
            ))}
          </div>
        </details>
      )}
      <p className={`text-[10px] ${muted}`}>
        {t('schedule.mealPenaltiesOvertimeMinorsHoursAndForced')}
      </p>
    </div>
  );
};
