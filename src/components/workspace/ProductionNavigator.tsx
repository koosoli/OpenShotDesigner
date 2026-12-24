import { useRef, useState, type ComponentType } from 'react';
import {
  ChevronDown, LayoutGrid, FolderOpen, PanelLeftClose, PanelLeftOpen,
  PencilRuler, Printer, Radio, Search,
} from 'lucide-react';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { MODULE_PICKER_GROUPS } from '../../domain/workspace';
import type { PickableModule } from '../../domain/workspace/moduleLabels';
import { useMediaQuery } from '../../utils/useMediaQuery';
import {
  readFoldedNavigatorGroups, readNavigatorCollapsed, requestOnSetMode, requestScheduleView, writeFoldedNavigatorGroups, writeNavigatorCollapsed,
} from '../../utils/uiPrefs';
import { ProductionOverview } from './ProductionOverview';
import { useScheduleView } from './useScheduleView';
import { useWorkspacePins } from './useWorkspacePins';
import { useWorkspaceLayout } from './useWorkspaceLayout';
import { RAIL_QUERY, scheduleDestinations, shortLabels, workspaceIcons } from './workspaceDestinations';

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
  const { openDashboard, openExportModal, activeRightTab, setActiveRightTab, isRightPanelOpen, setRightPanelOpen } = useWorkspaceUI();
  const rail = useMediaQuery(RAIL_QUERY);
  const [overview, setOverview] = useState(false);
  const overviewTrigger = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(readNavigatorCollapsed);
  const [folded, setFolded] = useState(readFoldedNavigatorGroups);
  const scheduleView = useScheduleView();
  const { pins } = useWorkspacePins();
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
    <RailLink key={id} id={tabsLayout ? undefined : `tab-${id}`} icon={workspaceIcons[id]} label={label} name={`Open ${label}`}
      current={isCurrent(id)} onClick={() => choose(id)} />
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
  const pinned = pins.flatMap(pin => modules.filter(item => item.id === pin));

  return <>
    <nav aria-label="Production navigator" className={`studio-navigator studio-navigator-rail ${collapsed ? 'studio-navigator-small' : ''}`}>
      <div className="studio-project-identity">
        <LayoutGrid className="size-4 text-accent-ink" />
        <h2 className="flex-1 text-sm font-semibold">Workspaces</h2>
        <button type="button" className="studio-rail-toggle" onClick={toggleCollapsed}
          title={collapsed ? 'Expand the navigator' : 'Collapse the navigator to icons'}
          aria-label={collapsed ? 'Expand production navigator' : 'Collapse production navigator'}>
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>
      <button ref={overviewTrigger} type="button" onClick={() => setOverview(true)} title="Find a workspace"
        className="studio-search-trigger" aria-haspopup="dialog">
        <Search className="studio-rail-icon" /><span>Find a workspace</span>
      </button>
      <div className="studio-rail-content studio-scroll">
        {moduleLink('overview', 'Overview')}
        {pinned.length > 0 && <section aria-label="Pinned workspaces" className="studio-rail-group studio-pinned">
          {!collapsed && <h2 className="studio-rail-heading">Pinned</h2>}
          {pinned.map(({ id, label }) => (
            <RailLink key={id} icon={workspaceIcons[id]} label={shortLabels[id] ?? label}
              name={`Pinned: ${shortLabels[id] ?? label}`} onClick={() => choose(id)} />
          ))}
        </section>}
        {groups.map(group => {
          const open = collapsed || !folded.includes(group.label);
          const holdsCurrent = group.modules.some(module => module.id !== 'overview' && isCurrent(module.id))
            || (group.label === FLOOR_PLAN_GROUP && isCurrent('inspector'));
          // Overview sits at the top of the rail; the floor plan leads shoot prep.
          const listed = group.modules.filter(module => module.id !== 'overview');
          return <section key={group.label} aria-label={`${group.label} workspaces`} className="studio-rail-group">
            <h2>
              <button type="button" className="studio-rail-heading" aria-expanded={open}
                aria-label={`${group.label} workspaces`}
                data-current={holdsCurrent || undefined} onClick={() => toggleGroup(group.label)}>
                <span>{group.label}</span>
                <ChevronDown className="size-3.5" />
              </button>
            </h2>
            {open && group.label === FLOOR_PLAN_GROUP && (
              <RailLink id={tabsLayout ? undefined : 'tab-inspector'} icon={PencilRuler} label="Floor plan" name="Open Floor plan"
                current={!isRightPanelOpen || isCurrent('inspector')} onClick={() => choose('inspector')} />
            )}
            {open && listed.map(({ id, label }) => id === 'schedule' && !collapsed
              ? scheduleDestinations.map(({ view, label: viewLabel, icon }) => (
                <RailLink key={view} icon={icon} label={viewLabel} name={`Open ${viewLabel}`}
                  current={isCurrent('schedule') && scheduleView === view}
                  onClick={() => { requestScheduleView(view); choose('schedule'); }} />
              ))
              : moduleLink(id, shortLabels[id] ?? label))}
          </section>;
        })}
      </div>
      <div className="studio-rail-footer">
        <RailLink icon={Radio} label="Live shot tracker" name="Open live shot tracker" onClick={requestOnSetMode} />
        <RailLink icon={Printer} label="Export & print" onClick={() => openExportModal()} />
        <RailLink icon={FolderOpen} label="Project library" onClick={openDashboard} />
      </div>
    </nav>
    {overviewDialog}
  </>;
}
