import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, EyeOff, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { updateReadinessDismissalsCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { buildReadinessItems, readinessFingerprint, type ReadinessDismissal, type ReadinessItem } from '../../domain/readiness';
import { useDialogFocusTrap } from '../../utils/useDialogFocusTrap';
import { useLanguage } from '../../i18n/LanguageContext';
import { moduleLabel } from '../../i18n/workspaceLabels';
import type { I18nKey } from '../../i18n/dictionary';
type Translate = ReturnType<typeof useLanguage>['t'];

/**
 * Domain readiness label/detail templates, rebuilt for display only.
 * Anchored patterns capture the variable part (user-entered names pass
 * through verbatim); anything unmatched — including schedule-health labels,
 * whose structured fields do not reach this component — falls back to the
 * original English string. Non-Chinese languages keep the original.
 */
const READINESS_PATTERNS: Array<[RegExp, I18nKey, string[]]> = [
  [/^(.+) is not ready to issue$/, 'shell.ready.dayNotReady', ['name']],
  [/^Shot (.+) attempted without coverage$/, 'shell.ready.shotNoCoverage', ['number']],
  [/^Overdue: (.+)$/, 'shell.ready.overdue', ['title']],
  [/^(.+) has no address$/, 'shell.ready.noAddress', ['name']],
  [/^(.+) is not assigned to a circuit$/, 'shell.ready.noCircuit', ['name']],
  [/^(.+) has unknown power draw$/, 'shell.ready.unknownPower', ['name']],
  [/^(.+) is overloaded$/, 'shell.ready.overloaded', ['name']],
  [/^(.+) has unbalanced phases$/, 'shell.ready.unbalanced', ['name']],
  [/^(.+) has an unknown DMX footprint$/, 'shell.ready.unknownDmxFootprint', ['name']],
  [/^DMX overlap: (.+) \/ (.+)$/, 'shell.ready.dmxOverlap', ['left', 'right']],
  [/^(.+) has an invalid DMX patch$/, 'shell.ready.invalidDmx', ['name']],
  [/^(.+) has no profile$/, 'shell.ready.trussNoProfile', ['name']],
  [/^(.+) has incomplete technical data$/, 'shell.ready.trussIncomplete', ['name']],
  [/^Shot (.+) is not on any shooting day$/, 'shell.ready.shotUnscheduled', ['number']],
  [/^(.+) wrapped with shots unlogged$/, 'shell.ready.wrappedUnlogged', ['name']],
  [/^(.+) has no shooting location$/, 'shell.ready.noShootLocation', ['name']],
  [/^(.+) changed since Rev (.+) was issued$/, 'shell.ready.callsheetStale', ['name', 'revision']],
  [/^Due (\S+) · (.+)$/, 'shell.ready.duePriority', ['date', 'priority']],
  [/^Due (\S+)$/, 'shell.ready.due', ['date']],
  [/^([\d.]+) A planned on a (.+) A circuit \(known loads only\)\.$/, 'shell.ready.overloadDetail', ['used', 'capacity']],
  [/^Leg L(.+) carries the most at (.+)% spread — move circuits across legs\.$/, 'shell.ready.unbalancedDetail', ['leg', 'percent']],
  [/^(U\d+:\d+) cannot be checked for overlaps until its fixture mode is set\.$/, 'shell.ready.dmxFootprintDetail', ['start']],
  [/^Both occupy channels in universe (.+)\.$/, 'shell.ready.dmxOverlapDetail', ['universe']],
  [/^(.+) · add it to a strip or mark it unplanned\.$/, 'shell.ready.shotUnscheduledDetail', ['name']],
  // Schedule-health labels: same templates/keys as i18n/catalogDisplay, with
  // the day name captured instead of supplied (it is not on the readiness item).
  [/^(.+) shoots at (\d+) locations — (\d+) company moves\.$/, 'domain.schedule.companyMoves', ['day', 'count', 'moves']],
  [/^(.+) spans (\d+) km — (.+) to (.+) \(straight line\)\.$/, 'domain.schedule.distantLocations', ['day', 'km', 'from', 'to']],
  [/^(\d+) cast members? (?:is|are) called across (.+)'s (\d+) km: (.+)\.$/, 'domain.schedule.castSplit', ['count', 'day', 'km', 'names']],
  [/^(.+) has (.+) of work scheduled in a (.+) day\.$/, 'domain.schedule.dayOverruns', ['day', 'work', 'window']],
  [/^(.+) (?:is|are) marked unavailable on (.+) \((.+)\)\.$/, 'domain.schedule.castUnavailableDate', ['names', 'day', 'date']],
  [/^(.+) (?:is|are) marked unavailable on (.+)\.$/, 'domain.schedule.castUnavailable', ['names', 'day']],
  [/^(.+) turnaround: (.+) wraps (.+), (.+) calls (.+)\.$/, 'domain.schedule.shortTurnaround', ['duration', 'previous', 'wrap', 'day', 'call']],
];

const READINESS_FIXED: Record<string, I18nKey> = {
  'No good base take; a good PU does not cover the planned shot.': 'shell.ready.shotNoCoverageDetail',
  'Call sheets and transport plans cannot provide an address.': 'shell.ready.noAddressDetail',
  'It cannot be included in circuit loading or phase balance.': 'shell.ready.noCircuitDetail',
  'Enter authoritative watts or link a fixture profile before calculating load.': 'shell.ready.unknownPowerDetail',
  'Its patch cannot be checked for overlaps until its fixture mode is set.': 'shell.ready.dmxPatchDetail',
  'Its universe/address cannot place its footprint; re-patch before the plot.': 'shell.ready.invalidDmxDetail',
  'Geometry, self-weight and dimensions cannot be verified.': 'shell.ready.trussNoProfileDetail',
  'Length or self-weight is unknown; rigging totals remain incomplete.': 'shell.ready.trussIncompleteDetail',
  'Its strips resolve to no location; link one before issuing.': 'shell.ready.noShootLocationDetail',
  'Each move costs setup time the day plan may not account for.': 'shell.ready.scheduleDetail.companyMoves',
  'Travel between these sets will eat into the shooting day.': 'shell.ready.scheduleDetail.distantLocations',
  'A performer has to travel mid-day; check their call and wrap.': 'shell.ready.scheduleDetail.castSplit',
  'Crew rest falls below the agreed minimum between wrap and call.': 'shell.ready.scheduleDetail.shortTurnaround',
  'Estimated work does not fit between the call and the planned wrap.': 'shell.ready.scheduleDetail.dayOverruns',
  'A performer is called on a day they are marked unavailable.': 'shell.ready.scheduleDetail.castUnavailable',
  'Truss run': 'shell.ready.trussRun',
};

const MISSING_KEYS: Record<string, I18nKey> = {
  date: 'shell.ready.missingDate',
  'crew call': 'shell.ready.missingCrewCall',
  schedule: 'shell.ready.missingSchedule',
  'nearest hospital': 'shell.ready.missingHospital',
};

const localiseReadinessText = (t: Translate, lang: string, text: string): string => {
  if (lang !== 'zh') return text;
  const fixed = READINESS_FIXED[text];
  if (fixed) return t(fixed);
  let m = text.match(/^Missing (.+)$/);
  if (m) {
    const items = m[1].split(', ').map((item) => (MISSING_KEYS[item] ? t(MISSING_KEYS[item]) : item));
    return t('shell.ready.missing', { items: items.join('、') });
  }
  m = text.match(/^(\d+) crew\/cast rates? missing$/);
  if (m) return t(m[1] === '1' ? 'shell.ready.crewRatesMissingOne' : 'shell.ready.crewRatesMissingMany', { count: m[1] });
  m = text.match(/^(\d+) equipment rates? missing$/);
  if (m) return t(m[1] === '1' ? 'shell.ready.equipmentRatesMissingOne' : 'shell.ready.equipmentRatesMissingMany', { count: m[1] });
  m = text.match(/^(\d+) scheduled shots? ha(?:s|ve) no takes\.$/);
  if (m) return t(m[1] === '1' ? 'shell.ready.unloggedOne' : 'shell.ready.unloggedMany', { count: m[1] });
  m = text.match(/^(\d+) fields? differ \((.+)\)\. Issue a new revision or revert\.$/);
  if (m) return t(m[1] === '1' ? 'shell.ready.callsheetStaleDetailOne' : 'shell.ready.callsheetStaleDetail', { count: m[1], fields: m[2] });
  for (const [pattern, key, names] of READINESS_PATTERNS) {
    const match = text.match(pattern);
    if (match) {
      const params = Object.fromEntries(names.map((name, i) => [name, match[i + 1]]));
      if (params.name === 'Truss run') params.name = t('shell.ready.trussRun');
      return t(key, params);
    }
  }
  return text;
};


/** `inline` sits in a bar (full-page workspaces); otherwise it floats over the plan. */
export const ProductionReadiness: React.FC<{ inline?: boolean }> = ({ inline = false }) => {
  const { project, runCommand, displaySettings } = useFloorPlan();
  const { setActiveRightTab, setRightPanelOpen } = useWorkspaceUI();
  const { t, lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [showDismissed, setShowDismissed] = useState(false);
  const dialogRef = useDialogFocusTrap(open);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  const allItems = useMemo(() => buildReadinessItems(project), [project]);
  const dismissals = project.readinessDismissals ?? [];
  const isDismissed = (item: ReadinessItem) => dismissals.some(
    (entry) => entry.itemId === item.id && entry.fingerprint === readinessFingerprint(item),
  );
  const items = allItems.filter((item) => !isDismissed(item));
  const dismissedItems = allItems.filter(isDismissed);

  const blockers = items.filter((item) => item.severity === 'blocker').length;
  const warnings = items.length - blockers;
  const navigate = (tab: RightTab) => {
    setActiveRightTab(tab);
    setRightPanelOpen(true);
    setOpen(false);
  };
  const mutateDismissals = (change: (current: ReadinessDismissal[]) => ReadinessDismissal[]) =>
    runCommand(updateReadinessDismissalsCommand, { update: change });
  const dismiss = (item: ReadinessItem) => mutateDismissals((current) => [
    ...current.filter((entry) => entry.itemId !== item.id),
    { itemId: item.id, fingerprint: readinessFingerprint(item), dismissedAt: new Date().toISOString() },
  ]);
  const restore = (item: ReadinessItem) => mutateDismissals((current) =>
    current.filter((entry) => !(entry.itemId === item.id && entry.fingerprint === readinessFingerprint(item))),
  );

  if (displaySettings.showProductionReadiness !== true) return null;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={`${inline ? 'h-8 px-2.5 rounded-lg whitespace-nowrap' : 'absolute top-3 right-3 z-30 h-9 px-3 rounded-xl shadow-lg backdrop-blur'} border flex items-center gap-2 text-[11px] font-bold ${blockers ? 'border-rose-500/60 bg-rose-950/85 text-rose-100' : warnings ? 'border-amber-500/60 bg-amber-950/85 text-amber-100' : 'border-emerald-500/60 bg-emerald-950/85 text-emerald-100'}`}
        title={t('readiness.open')}
      >
        {items.length ? <AlertTriangle className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
        {inline ? <>{t('readiness.short')} · {blockers + warnings}</> : <>{t('readiness.summary', { blockers, warnings })}</>}
        {!inline && dismissedItems.length > 0 && <span className="opacity-60">{t('readiness.hidden', { count: dismissedItems.length })}</span>}
      </button>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div ref={dialogRef} tabIndex={-1} className={`relative w-full max-w-2xl max-h-[78vh] overflow-hidden rounded-2xl border shadow-2xl bg-surface border-line-strong text-ink`} role="dialog" aria-modal="true" aria-labelledby="readiness-title">
            <div className="p-4 border-b border-inherit flex items-start justify-between gap-3">
              <div><h2 id="readiness-title" className="font-black flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-ok" /> {t('readiness.title')}</h2><p className="text-[11px] opacity-60 mt-1">{t('readiness.desc')}</p></div>
              <button onClick={() => setOpen(false)} aria-label={t('readiness.close')} className="p-1.5"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[62vh]">
              {items.length === 0 ? (
                <div className="py-8 text-center"><CheckCircle2 className="w-10 h-10 text-ok mx-auto" /><div className="mt-2 font-bold">{t('readiness.noBlockers')}</div><p className="text-xs opacity-60 mt-1">{t('readiness.notCert')}</p></div>
              ) : (
                <div className="space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className={`w-full rounded-xl border flex items-stretch border-line hover:bg-surface-hover`}>
                      <button onClick={() => navigate(item.tab)} className="flex-1 min-w-0 text-left p-3 flex gap-3">
                        <AlertTriangle className={`w-4 h-4 mt-0.5 shrink-0 ${item.severity === 'blocker' ? 'text-rose-500' : 'text-warn'}`} />
                        <span className="flex-1"><span className="block text-xs font-bold">{localiseReadinessText(t, lang, item.label)}</span><span className="block text-[10px] opacity-60 mt-0.5">{localiseReadinessText(t, lang, item.detail)}</span></span>
                        <span className="text-[10px] uppercase font-bold opacity-50">{t('readiness.openTab', { tab: lang === 'en' ? item.tab : moduleLabel(t, item.tab, item.tab) })}</span>
                      </button>
                      <button onClick={() => dismiss(item)} aria-label={t('readiness.dismiss', { label: localiseReadinessText(t, lang, item.label) })} title={t('readiness.dismissUntil')} className="px-3 border-l border-inherit opacity-55 hover:opacity-100"><EyeOff className="w-4 h-4" /></button>
                    </div>
                  ))}
                </div>
              )}
              {dismissedItems.length > 0 && (
                <div className="mt-4 pt-3 border-t border-inherit">
                  <button onClick={() => setShowDismissed((value) => !value)} className="text-[10px] font-bold opacity-60 hover:opacity-100">{t('readiness.dismissed', { action: showDismissed ? t('readiness.hide') : t('readiness.show'), count: dismissedItems.length })}</button>
                  {showDismissed && <div className="mt-2 space-y-1.5">{dismissedItems.map((item) => <div key={item.id} className="rounded-lg border border-inherit p-2.5 flex items-center gap-2 opacity-65"><EyeOff className="w-3.5 h-3.5" /><span className="flex-1 text-xs">{localiseReadinessText(t, lang, item.label)}</span><button onClick={() => restore(item)} aria-label={t('readiness.restore', { label: localiseReadinessText(t, lang, item.label) })} title={t('readiness.restoreFinding')}><RotateCcw className="w-3.5 h-3.5" /></button></div>)}</div>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
