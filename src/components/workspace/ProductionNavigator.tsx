import { useRef, useState, type ComponentType } from 'react';
import {
  ChevronDown, GripVertical, LayoutGrid, FolderOpen, PanelLeftClose, PanelLeftOpen,
  PencilRuler, Printer, Radio, Search,
} from 'lucide-react';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { MODULE_PICKER_GROUPS, cnDepartmentEntries } from '../../domain/workspace';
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
import { cnDepartmentLabel, groupLabel, moduleShortLabel, scheduleViewLabel } from '../../i18n/workspaceLabels';
import { usePermissions } from '../../context/PermissionsContext';
import { EditionSelect } from '../common/EditionSelect';
import { useCnDepartmentOrder } from './useCnDepartmentOrder';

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
  const { t, edition } = useLanguage();
  const { openDashboard, openExportModal, activeRightTab, setActiveRightTab, activeCnEntry, openCnEntry, isRightPanelOpen, setRightPanelOpen } = useWorkspaceUI();
  const rail = useMediaQuery(RAIL_QUERY);
  const [overview, setOverview] = useState(false);
  const overviewTrigger = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(readNavigatorCollapsed);
  const [folded, setFolded] = useState(readFoldedNavigatorGroups);
  const scheduleView = useScheduleView();
  const { pins } = useWorkspacePins();
  const { departments: cnDepartments, reorder: reorderCnDepartment } = useCnDepartmentOrder();
  const [dragDept, setDragDept] = useState<string | null>(null);
  const [dropDept, setDropDept] = useState<string | null>(null);
  const perm = usePermissions();
  const visible = (id: string) => perm.access(id) !== 'hidden';
  // The panel's tab strip carries the tab ids while it is showing.
  const workspaceLayout = useWorkspaceLayout();
  const tabsLayout = edition !== 'cn' && workspaceLayout === 'tabs'; // 中国版只保留整页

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

  const editionToggle = !collapsed && <EditionSelect className="mx-1 mb-1" />;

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
        {edition === 'cn' && (
          <section aria-label={t('cn.departments')} className="studio-rail-group">
            {cnDepartments.map(dept => {
              const entries = cnDepartmentEntries(dept)
                .filter(({ entry }) => visible(entry.module === 'inspector' ? 'floorplan' : entry.module));
              if (!entries.length) return null;
              const holdsCurrent = isRightPanelOpen && activeCnEntry !== null
                && activeCnEntry.startsWith(`${dept.id}:`);
              const first = entries[0];
              return (
                <div key={dept.id} data-cn-dept={dept.id}
                  draggable={!collapsed}
                  onDragStart={(event) => {
                    setDragDept(dept.id);
                    event.dataTransfer.setData('text/plain', dept.id);
                    event.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => { setDragDept(null); setDropDept(null); }}
                  onDragOver={(event) => {
                    if (!dragDept || dragDept === dept.id) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    setDropDept(dept.id);
                  }}
                  onDragLeave={() => { if (dropDept === dept.id) setDropDept(null); }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const from = event.dataTransfer.getData('text/plain') || dragDept;
                    if (from) reorderCnDepartment(from, dept.id);
                    setDragDept(null); setDropDept(null);
                  }}
                  className={`rounded-md ${dragDept === dept.id ? 'opacity-40' : ''} ${dropDept === dept.id && dragDept !== dept.id ? 'shadow-[inset_0_2px_0_var(--osd-accent)]' : ''}`}>
                  <button type="button" data-current={holdsCurrent || undefined}
                    aria-label={cnDepartmentLabel(t, dept.id)}
                    title={collapsed ? cnDepartmentLabel(t, dept.id) : t('cn.deptDragHint', { name: cnDepartmentLabel(t, dept.id) })}
                    onClick={() => {
                      if (first.entry.scheduleView) requestScheduleView(first.entry.scheduleView);
                      openCnEntry(first.key, first.entry.module as RightTab);
                      setRightPanelOpen(true);
                      setOverview(false);
                    }}
                    className="studio-rail-link data-[current]:bg-accent-soft data-[current]:text-accent-ink data-[current]:font-semibold">
                    {!collapsed && <GripVertical className="size-3.5 shrink-0 cursor-grab text-ink-muted" aria-hidden="true" />}
                    <span>{cnDepartmentLabel(t, dept.id)}</span>
                    {collapsed && <span aria-hidden="true" className="cn-dept-initial">{cnDepartmentLabel(t, dept.id).slice(0, 1)}</span>}
                  </button>
                </div>
              );
            })}
          </section>
        )}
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
