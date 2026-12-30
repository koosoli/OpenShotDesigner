import { PencilRuler } from 'lucide-react';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import {
  CN_DEPARTMENTS, cnDepartmentEntries, cnHomeOf, isCnEntryCurrent, type CnEntry,
} from '../../domain/workspace';
import { requestScheduleView } from '../../utils/uiPrefs';
import { useLanguage } from '../../i18n/LanguageContext';
import { cnDepartmentLabel, cnPhaseLabel, moduleShortLabel, scheduleViewLabel } from '../../i18n/workspaceLabels';
import type { I18nKey } from '../../i18n/dictionary';
import { usePermissions } from '../../context/PermissionsContext';
import { scheduleDestinations, workspaceIcons } from './workspaceDestinations';
import { useScheduleView } from './useScheduleView';

type Translate = ReturnType<typeof useLanguage>['t'];

/** The name one 中国版 entry shows, wherever it is listed. */
export function cnEntryLabel(t: Translate, entry: CnEntry): string {
  const dest = entry.scheduleView
    ? scheduleDestinations.find((item) => item.view === entry.scheduleView)
    : undefined;
  return entry.labelKey ? t(entry.labelKey as I18nKey)
    : dest ? scheduleViewLabel(t, dest.view, dest.label)
    : entry.module === 'inspector' ? t('workspace.floorPlan')
    : moduleShortLabel(t, entry.module, entry.module);
}

/**
 * 中国版 department tabs across the top of the main area (Jamie,
 * 2026-12-30): the left rail lists departments only; clicking one
 * opens it and its entries line up here as tabs, the way the schedule
 * views do. The phase （筹备/实拍/后期/交付） rides on each tab as a
 * small tag instead of a second level of expansion. Only the exact
 * entry clicked highlights — a shared module's copy under another
 * department stays unlit (Jamie, 2026-12-29). 原版 shows nothing here.
 */
export function CnDepartmentTabs() {
  const { t, edition } = useLanguage();
  const { activeRightTab, activeCnEntry, openCnEntry, setRightPanelOpen } = useWorkspaceUI();
  const scheduleView = useScheduleView();
  const perm = usePermissions();
  if (edition !== 'cn' || activeRightTab === 'overview') return null;

  // The department actually clicked wins; a panel reached any other
  // way falls back to the first department listing its module.
  const clickedDept = activeCnEntry?.split(':')[0];
  const dept = CN_DEPARTMENTS.find((item) => item.id === clickedDept)
    ?? CN_DEPARTMENTS.find((item) => item.id === cnHomeOf(activeRightTab)?.department);
  if (!dept) return null;
  const entries = cnDepartmentEntries(dept)
    .filter(({ entry }) => perm.access(entry.module === 'inspector' ? 'floorplan' : entry.module) !== 'hidden');
  if (!entries.length) return null;

  return (
    <nav aria-label={cnDepartmentLabel(t, dept.id)} data-cn-dept-tabs={dept.id}
      className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-line bg-surface px-2 py-1">
      <span className="shrink-0 px-1 text-xs font-bold text-ink">{cnDepartmentLabel(t, dept.id)}</span>
      {entries.map(({ phase, entry, key }) => {
        const dest = entry.scheduleView
          ? scheduleDestinations.find((item) => item.view === entry.scheduleView)
          : undefined;
        const Icon = entry.module === 'inspector' ? PencilRuler
          : dest ? dest.icon : workspaceIcons[entry.module as RightTab];
        // Exact clicked entry, or — after switching views inside the
        // schedule module itself — this department's entry for the
        // view now showing. Either way at most one tab lights.
        const current = isCnEntryCurrent(activeCnEntry, dept.id, phase, entry, activeRightTab, scheduleView)
          || (entry.module === 'schedule' && activeRightTab === 'schedule'
            && entry.scheduleView === scheduleView
            && clickedDept === dept.id);
        return (
          <button key={key} type="button" data-cn-entry={key}
            aria-current={current ? 'page' : undefined}
            onClick={() => {
              if (entry.scheduleView) requestScheduleView(entry.scheduleView);
              openCnEntry(key, entry.module as RightTab);
              setRightPanelOpen(true);
            }}
            className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-ink-muted hover:bg-surface-hover aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent-ink">
            <Icon className="size-[15px] shrink-0" />
            {cnEntryLabel(t, entry)}
            <span className="rounded bg-surface-muted px-1 text-[9px] font-bold text-ink-muted">
              {cnPhaseLabel(t, phase)}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
