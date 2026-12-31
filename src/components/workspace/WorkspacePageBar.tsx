import { ChevronDown, ChevronRight, ChevronUp, Columns2, Maximize2, PanelRight, PanelRightClose, PanelTop, MoveHorizontal, Pin, PinOff, X } from 'lucide-react';
import { useWorkspacePins } from './useWorkspacePins';
import { useMediaQuery } from '../../utils/useMediaQuery';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { ProductionReadiness } from '../dashboard/ProductionReadiness';
import { ReviewNotes } from '../dashboard/ReviewNotes';
import { cnAllEntries, cnHomeOf, MODULE_PICKER_GROUPS, offersLayoutChoice, type CnPhaseId } from '../../domain/workspace';
import { cnEntryLabel } from './CnDepartmentTabs';
import { useScheduleView } from './useScheduleView';
import { useWorkspaceLayout } from './useWorkspaceLayout';
import { writeWorkspaceLayout } from '../../utils/uiPrefs';
import { RAIL_QUERY, scheduleDestinations, workspaceIcons } from './workspaceDestinations';
import { useLanguage } from '../../i18n/LanguageContext';
import { cnDepartmentLabel, groupLabel, moduleShortLabel, scheduleViewLabel } from '../../i18n/workspaceLabels';

interface Props {
  fullPage: boolean;
  onToggleFullPage: () => void;
  onClose: () => void;
  /** Phones show the panel as a bottom sheet with three heights. */
  sheet?: { shrink: () => void; enlarge: () => void };
  /** Desktop side panel width presets. */
  width?: { value: number; cycle: () => void };
}

/** Says where you are, and holds the one layout choice: full page or beside the plan. */
export function WorkspacePageBar({ fullPage, onToggleFullPage, onClose, sheet, width }: Props) {
  const { t, edition } = useLanguage();
  const { activeRightTab, activeCnEntry } = useWorkspaceUI();
  const group = MODULE_PICKER_GROUPS.find(entry => entry.modules.some(module => module.id === activeRightTab));
  const module = group?.modules.find(entry => entry.id === activeRightTab);
  const scheduleView = useScheduleView();
  const layout = useWorkspaceLayout();
  const scheduleDest = scheduleDestinations.find(entry => entry.view === scheduleView);
  // 中国版标题统一「部门 > 当前页签名」 (Jamie, 2026-12-30): the title
  // uses the exact tab name clicked （组员， not 演职）, and the floor
  // plan reads 场景平面图， never 检查器.
  const cnClickedEntry = edition === 'cn' && activeCnEntry
    ? cnAllEntries().find((item) => item.key === activeCnEntry && item.entry.module === activeRightTab)
    : undefined;
  const label = edition === 'cn' && activeRightTab === 'overview' ? t('cn.home')
    : cnClickedEntry ? (cnClickedEntry.entry.module === 'schedule'
        ? t(cnClickedEntry.department === 'production' ? 'cn.entry.schedule' : 'cn.entry.callSheet')
        : cnEntryLabel(t, cnClickedEntry.entry))
    : edition === 'cn' && activeRightTab === 'inspector' ? t('workspace.floorPlan')
    : activeRightTab === 'inspector' ? t('workspace.inspector')
    : activeRightTab === 'schedule' ? scheduleViewLabel(t, scheduleView, scheduleDest?.label ?? t('workspace.short.schedule'))
      : moduleShortLabel(t, activeRightTab, module?.label ?? '');
  // Breadcrumb follows the department entry actually clicked (shared
  // modules live under many departments); cnHomeOf is only the fallback
  // for panels reached outside the department navigation.
  const clicked = edition === 'cn' && activeCnEntry
    ? (() => {
        const [department, phase, module] = activeCnEntry.split(':');
        return module === activeRightTab ? { department, phase: phase as CnPhaseId } : undefined;
      })()
    : undefined;
  const cnHome = edition === 'cn' ? (clicked ?? cnHomeOf(activeRightTab)) : undefined;
  const section = edition === 'cn'
    ? (activeRightTab === 'overview' ? undefined
      : cnHome ? cnDepartmentLabel(t, cnHome.department) : undefined)
    : activeRightTab === 'inspector' ? t('workspace.floorPlan') : group ? groupLabel(t, group.label) : undefined;
  const Icon = workspaceIcons[activeRightTab];
  const rail = useMediaQuery(RAIL_QUERY);
  const { pins, togglePin } = useWorkspacePins();
  const pinned = pins.includes(activeRightTab);
  const pinName = activeRightTab === 'schedule' ? t('workspace.short.schedule') : label;
  const pinLabel = pinned ? t('common.unpinNavigator', { name: pinName }) : t('common.pinNavigator', { name: pinName });

  return (
    <div className="studio-pagebar">
      <div className="studio-breadcrumb" title={section && section !== label ? `${section} / ${label}` : label}>
        <Icon className="size-4 shrink-0 text-accent-ink" />
        {(fullPage || edition === 'cn') && section && section !== label && <><span>{section}</span><ChevronRight className="size-3 shrink-0" aria-hidden="true" /></>}
        <strong>{label}</strong>
        {rail && activeRightTab !== 'inspector' && (
          <button type="button" className="studio-pin" title={pinLabel} aria-label={pinLabel}
            aria-pressed={pinned} onClick={() => togglePin(activeRightTab)}>
            {pinned ? <PinOff size={15} /> : <Pin size={15} />}
          </button>
        )}
      </div>
      <div className="studio-pagebar-actions">
        {fullPage && <><ProductionReadiness inline /><ReviewNotes inline /></>}
        {/* 整页/页签 layout choice lives only on shoot-prep workspaces;
            every other module is always a full page (Jamie, 2026-12-29). */}
        {/* 中国版只保留整页，页签切换删掉 (Jamie, 2026-12-30). */}
        {!sheet && edition !== 'cn' && offersLayoutChoice(activeRightTab) && (
          <div role="group" aria-label={t('nav.openWorkspacesAs')} className="studio-segmented">
            <button type="button" aria-label={t('nav.pages')} aria-pressed={layout === 'pages'} onClick={() => writeWorkspaceLayout('pages')}
              title={t('nav.pagesTitle')}><PanelTop className="size-3.5" /><span>{t('nav.pages')}</span></button>
            <button type="button" aria-label={t('nav.tabs')} aria-pressed={layout === 'tabs'} onClick={() => writeWorkspaceLayout('tabs')}
              title={t('nav.tabsTitle')}><PanelRight className="size-3.5" /><span>{t('nav.tabs')}</span></button>
          </div>
        )}
        {activeRightTab !== 'inspector' && edition !== 'cn' && offersLayoutChoice(activeRightTab) && (
          <button type="button" className="studio-ghost-button" onClick={onToggleFullPage}
            aria-label={fullPage ? t('nav.showBesidePlan') : t('nav.fullPage')}
            title={fullPage ? t('nav.besidePlanTitle') : t('nav.fullPageTitle')}>
            {fullPage ? <Columns2 className="size-4" /> : <Maximize2 className="size-4" />}
            <span>{fullPage ? t('nav.showBesidePlan') : t('nav.fullPage')}</span>
          </button>
        )}
        {!fullPage && sheet && <>
          <button type="button" className="studio-ghost-button" onClick={sheet.shrink} title={t('nav.shrinkPanel')} aria-label={t('nav.shrinkSidePanel')}>
            <ChevronDown className="size-4" />
          </button>
          <button type="button" className="studio-ghost-button" onClick={sheet.enlarge} title={t('nav.enlargePanel')} aria-label={t('nav.enlargeSidePanel')}>
            <ChevronUp className="size-4" />
          </button>
        </>}
        {!fullPage && width && edition !== 'cn' && (
          <button type="button" className="studio-ghost-button font-mono" onClick={width.cycle}
            title={t('nav.panelWidth', { value: width.value })} aria-label={t('nav.changePanelWidth')}>
            <MoveHorizontal className="size-4" />
          </button>
        )}
        <button type="button" className="studio-ghost-button" onClick={onClose}
          title={fullPage ? t('nav.closeReturnPlan') : t('nav.hidePanel')}
          aria-label={fullPage ? t('nav.closeReturnPlan') : sheet ? t('nav.hideSidePanel') : t('nav.collapseSidebar')}>
          {fullPage || sheet ? <X className="size-4" /> : <PanelRightClose className="size-4" />}
        </button>
      </div>
    </div>
  );
}
