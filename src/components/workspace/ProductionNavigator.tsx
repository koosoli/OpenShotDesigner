import { useRef, useState, type ComponentType } from 'react';
import {
  ChevronDown, LayoutGrid, FolderOpen, PanelLeftClose, PanelLeftOpen,
  PencilRuler, Printer, Radio, Search,
} from 'lucide-react';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { CN_DEPARTMENTS, CN_PHASES, MODULE_PICKER_GROUPS, type CnEntry } from '../../domain/workspace';
import type { PickableModule } from '../../domain/workspace/moduleLabels';
import { useMediaQuery } from '../../utils/useMediaQuery';
import {
  readFoldedNavigatorGroups, readNavigatorCollapsed, requestOnSetMode, requestScheduleView, writeFoldedNavigatorGroups, writeNavigatorCollapsed,
} from '../../utils/uiPrefs';
import { ProductionOverview } from './ProductionOverview';
import { useScheduleView } from './useScheduleView';
import { useWorkspacePins } from './useWorkspacePins';
import { useWorkspaceLayout } from './useWorkspaceLayout';
import { RAIL_QUERY, scheduleDestinations, workspaceIcons } from './workspaceDestinations';
import { useLanguage } from '../../i18n/LanguageContext';
import { cnDepartmentLabel, cnPhaseLabel, groupLabel, moduleShortLabel, scheduleViewLabel } from '../../i18n/workspaceLabels';
import type { I18nKey } from '../../i18n/dictionary';
import { usePermissions } from '../../context/PermissionsContext';

interface RailLinkProps {
  icon: ComponentType<{ className?: string }>;
  label: string;
  /** Screen-reader name; the panels have buttons with the same visible words. */
  name?: string;
  id?: string;
  current?: boolean;
  onClick: () => void;
}

function RailLink({ icon: Icon, label, name, id, current, onClick }: RailLinkProps) {
  return (
    <button type="button" id={id} className="studio-rail-link" title={label} aria-label={name ?? label}
      aria-current={current ? 'page' : undefined} onClick={onClick}>
      <Icon className="studio-rail-icon" /><span>{label}</span>
    </button>
  );
}

/** Every workspace of the production, one click away, on screens wide enough for a rail. */
/** The floor plan is not a module panel, so the rail lists it into its group by hand. */
const FLOOR_PLAN_GROUP = 'Shoot prep';

export function ProductionNavigator() {
  const { t, edition, setEdition } = useLanguage();
  const { openDashboard, openExportModal, activeRightTab, setActiveRightTab, isRightPanelOpen, setRightPanelOpen } = useWorkspaceUI();
  const rail = useMediaQuery(RAIL_QUERY);
  const [overview, setOverview] = useState(false);
  const overviewTrigger = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(readNavigatorCollapsed);
  const [folded, setFolded] = useState(readFoldedNavigatorGroups);
  const scheduleView = useScheduleView();
  const { pins } = useWorkspacePins();
  const perm = usePermissions();
  const visible = (id: string) => perm.access(id) !== 'hidden';
  // The panel's tab strip carries the tab ids while it is showing.
  const tabsLayout = useWorkspaceLayout() === 'tabs';

  function choose(id: RightTab) {
    setActiveRightTab(id);
    setRightPanelOpen(true);
    setOverview(false);
  }
  function toggleCollapsed() {
    writeNavigatorCollapsed(!collapsed);
    setCollapsed(!collapsed);
  }
  function toggleGroup(label: string) {
    const next = folded.includes(label) ? folded.filter(item => item !== label) : [...folded, label];
    writeFoldedNavigatorGroups(next);
    setFolded(next);
  }
  const isCurrent = (id: RightTab) => isRightPanelOpen && activeRightTab === id;
  const moduleLink = (id: RightTab, label: string) => (
    <RailLink key={id} id={tabsLayout ? undefined : `tab-${id}`} icon={workspaceIcons[id]} label={label} name={t('common.openNamed', { name: label })}
      current={isCurrent(id)} onClick={() => choose(id)} />
  );

  const cnEntryLink = (deptId: string, phase: string, entry: CnEntry, index: number) => {
    const permId = entry.module === 'inspector' ? 'floorplan' : entry.module;
    if (!visible(permId)) return null;
    const dest = entry.scheduleView
      ? scheduleDestinations.find((item) => item.view === entry.scheduleView)
      : undefined;
    const Icon = entry.module === 'inspector' ? PencilRuler
      : dest ? dest.icon : workspaceIcons[entry.module as RightTab];
    const label = entry.labelKey ? t(entry.labelKey as I18nKey)
      : dest ? scheduleViewLabel(t, dest.view, dest.label)
      : entry.module === 'inspector' ? t('workspace.floorPlan')
      : moduleShortLabel(t, entry.module, entry.module);
    const current = isCurrent(entry.module as RightTab)
      && (!entry.scheduleView || scheduleView === entry.scheduleView);
    return (
      <RailLink key={`${deptId}-${phase}-${entry.module}-${entry.scheduleView ?? ''}-${index}`}
        icon={Icon} label={label} name={t('common.openNamed', { name: label })}
        current={current}
        onClick={() => {
          if (entry.scheduleView) requestScheduleView(entry.scheduleView);
          choose(entry.module as RightTab);
        }} />
    );
  };
  const editionToggle = !collapsed && (
    <div role="group" aria-label={t('edition.label')} title={t('edition.switchNote')}
      className="mx-1 mb-1 flex rounded-lg border border-line p-0.5 text-xs font-semibold">
      {(['cn', 'intl'] as const).map((mode) => (
        <button key={mode} type="button" aria-pressed={edition === mode}
          onClick={() => setEdition(mode)}
          className={`flex-1 rounded-md px-2 py-1 ${edition === mode ? 'bg-accent-soft text-accent-ink' : 'text-ink-muted hover:bg-surface-hover'}`}>
          {t(mode === 'cn' ? 'edition.cn' : 'edition.intl')}
        </button>
      ))}
    </div>
  );

  const overviewDialog = overview && (
    <ProductionOverview onChoose={choose} onClose={() => {
      setOverview(false);
      overviewTrigger.current?.focus();
    }} />
  );

  // Narrower screens navigate from the panel's own tab strip and Workspaces menu;
  // a second bar there only took a row from the plan.
  if (!rail) return null;

  const groups: ReadonlyArray<{ label: string; modules: readonly PickableModule[] }> = MODULE_PICKER_GROUPS;
  const modules = groups.flatMap(group => group.modules);
  const pinned = pins.flatMap(pin => modules.filter(item => item.id === pin && visible(item.id)));

  return <>
    <nav aria-label={t('nav.productionNavigator')} className={`studio-navigator studio-navigator-rail ${collapsed ? 'studio-navigator-small' : ''}`}>
      <div className="studio-project-identity">
        <LayoutGrid className="size-4 text-accent-ink" />
        <h2 className="flex-1 text-sm font-semibold">{t('workspace.workspaces')}</h2>
        <button type="button" className="studio-rail-toggle" onClick={toggleCollapsed}
          title={collapsed ? t('nav.expandNavigator') : t('nav.collapseNavigator')}
          aria-label={collapsed ? t('nav.expandProductionNavigator') : t('nav.collapseProductionNavigator')}>
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>
      <button ref={overviewTrigger} type="button" onClick={() => setOverview(true)} title={t('nav.findWorkspace')}
        className="studio-search-trigger" aria-haspopup="dialog">
        <Search className="studio-rail-icon" /><span>{t('nav.findWorkspace')}</span>
      </button>
      {editionToggle}
      <div className="studio-rail-content studio-scroll">
        {visible('overview') && moduleLink('overview', edition === 'cn' ? t('cn.home') : t('workspace.overview'))}
        {pinned.length > 0 && <section aria-label={t('nav.pinnedWorkspaces')} className="studio-rail-group studio-pinned">
          {!collapsed && <h2 className="studio-rail-heading">{t('nav.pinned')}</h2>}
          {pinned.map(({ id, label }) => (
            <RailLink key={id} icon={workspaceIcons[id]} label={moduleShortLabel(t, id, label)}
              name={t('nav.pinnedNamed', { name: moduleShortLabel(t, id, label) })} onClick={() => choose(id)} />
          ))}
        </section>}
        {edition === 'cn' && CN_DEPARTMENTS.map(dept => {
          const foldKey = `cn:${dept.id}`;
          const open = collapsed || !folded.includes(foldKey);
          const phases = CN_PHASES
            .map(phase => ({ phase, entries: (dept.phases[phase] ?? [])
              .filter(entry => visible(entry.module === 'inspector' ? 'floorplan' : entry.module)) }))
            .filter(item => item.entries.length);
          if (!phases.length) return null;
          const holdsCurrent = phases.some(item => item.entries.some(entry => isCurrent(entry.module as RightTab)));
          return <section key={dept.id} aria-label={cnDepartmentLabel(t, dept.id)} className="studio-rail-group">
            <h2>
              <button type="button" className="studio-rail-heading" aria-expanded={open}
                aria-label={cnDepartmentLabel(t, dept.id)}
                data-current={holdsCurrent || undefined} onClick={() => toggleGroup(foldKey)}>
                <span>{cnDepartmentLabel(t, dept.id)}</span>
                <ChevronDown className="size-3.5" />
              </button>
            </h2>
            {open && phases.map(({ phase, entries }) => (
              <div key={phase}>
                {!collapsed && <h3 className="px-2 pb-0.5 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted">{cnPhaseLabel(t, phase)}</h3>}
                {entries.map((entry, index) => cnEntryLink(dept.id, phase, entry, index))}
              </div>
            ))}
          </section>;
        })}
        {edition === 'intl' && groups.map(group => {
          const open = collapsed || !folded.includes(group.label);
          const holdsCurrent = group.modules.some(module => module.id !== 'overview' && isCurrent(module.id))
            || (group.label === FLOOR_PLAN_GROUP && isCurrent('inspector'));
          // Overview sits at the top of the rail; the floor plan leads shoot prep.
          const listed = group.modules.filter(module => module.id !== 'overview' && visible(module.id));
          return <section key={group.label} aria-label={t('nav.groupWorkspaces', { group: groupLabel(t, group.label) })} className="studio-rail-group">
            <h2>
              <button type="button" className="studio-rail-heading" aria-expanded={open}
                aria-label={t('nav.groupWorkspaces', { group: groupLabel(t, group.label) })}
                data-current={holdsCurrent || undefined} onClick={() => toggleGroup(group.label)}>
                <span>{groupLabel(t, group.label)}</span>
                <ChevronDown className="size-3.5" />
              </button>
            </h2>
            {open && group.label === FLOOR_PLAN_GROUP && (
              <RailLink id={tabsLayout ? undefined : 'tab-inspector'} icon={PencilRuler} label={t('workspace.floorPlan')} name={t('common.openNamed', { name: t('workspace.floorPlan') })}
                current={!isRightPanelOpen || isCurrent('inspector')} onClick={() => choose('inspector')} />
            )}
            {open && listed.map(({ id, label }) => id === 'schedule' && !collapsed
              ? scheduleDestinations.map(({ view, label: viewLabel, icon }) => (
                <RailLink key={view} icon={icon} label={scheduleViewLabel(t, view, viewLabel)} name={t('common.openNamed', { name: scheduleViewLabel(t, view, viewLabel) })}
                  current={isCurrent('schedule') && scheduleView === view}
                  onClick={() => { requestScheduleView(view); choose('schedule'); }} />
              ))
              : moduleLink(id, moduleShortLabel(t, id, label)))}
          </section>;
        })}
      </div>
      <div className="studio-rail-footer">
        <RailLink icon={Radio} label={t('nav.liveShotTracker')} name={t('nav.openLiveShotTracker')} onClick={requestOnSetMode} />
        <RailLink icon={Printer} label={t('nav.exportPrint')} onClick={() => openExportModal()} />
        <RailLink icon={FolderOpen} label={t('nav.projectLibrary')} onClick={openDashboard} />
      </div>
    </nav>
    {overviewDialog}
  </>;
}
