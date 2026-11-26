import { useRef, useState, type ComponentType } from 'react';
import {
  ChevronDown, ChevronRight, Clapperboard, FolderOpen, PanelLeftClose, PanelLeftOpen,
  PencilRuler, Printer, Radio, Search,
} from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { MODULE_PICKER_GROUPS } from '../../domain/workspace';
import { useMediaQuery } from '../../utils/useMediaQuery';
import {
  readFoldedNavigatorGroups, readNavigatorCollapsed, requestOnSetMode, requestScheduleView, writeFoldedNavigatorGroups, writeNavigatorCollapsed,
} from '../../utils/uiPrefs';
import { ProductionOverview } from './ProductionOverview';
import { useScheduleView } from './useScheduleView';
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

/** Every workspace of the production, one click away; below the rail width it is a single bar. */
export function ProductionNavigator() {
  const { project, activeSetup, isModuleVisible } = useFloorPlan();
  const { openDashboard, openExportModal, activeRightTab, setActiveRightTab, isRightPanelOpen, setRightPanelOpen } = useWorkspaceUI();
  const rail = useMediaQuery(RAIL_QUERY);
  const [overview, setOverview] = useState(false);
  const overviewTrigger = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(readNavigatorCollapsed);
  const [folded, setFolded] = useState(readFoldedNavigatorGroups);
  const scheduleView = useScheduleView();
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

  if (!rail) {
    return <>
      <nav aria-label="Production navigator" className="studio-navigator studio-navigator-bar">
        <button ref={overviewTrigger} type="button" onClick={() => setOverview(true)}
          className="studio-search-trigger" aria-haspopup="dialog">
          <Search className="studio-rail-icon" /><span>Find a workspace</span>
        </button>
        <div className="studio-context-line"><ChevronRight className="size-3.5 shrink-0" /><span className="truncate">{activeSetup.name}</span></div>
      </nav>
      {overviewDialog}
    </>;
  }

  const groups = MODULE_PICKER_GROUPS.map(group => ({
    label: group.label,
    modules: group.modules.filter(module => isModuleVisible(module.id)),
  })).filter(group => group.modules.length);

  return <>
    <nav aria-label="Production navigator" className={`studio-navigator studio-navigator-rail ${collapsed ? 'studio-navigator-small' : ''}`}>
      <div className="studio-project-identity">
        <span className="studio-icon-tile"><Clapperboard className="size-[18px]" /></span>
        <div className="min-w-0 flex-1">
          <div className="studio-kicker">Production</div>
          <div className="truncate text-sm font-semibold" title={project.title}>{project.title || 'Untitled production'}</div>
        </div>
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
        <RailLink id={tabsLayout ? undefined : 'tab-inspector'} icon={PencilRuler} label="Floor plan" name="Open Floor plan"
          current={isCurrent('inspector')} onClick={() => choose('inspector')} />
        {groups.map(group => {
          const open = collapsed || !folded.includes(group.label);
          const holdsCurrent = group.modules.some(module => isCurrent(module.id));
          return <section key={group.label} aria-label={`${group.label} workspaces`} className="studio-rail-group">
            <h2>
              <button type="button" className="studio-rail-heading" aria-expanded={open}
                aria-label={`${group.label} workspaces`}
                data-current={holdsCurrent || undefined} onClick={() => toggleGroup(group.label)}>
                <span>{group.label}</span>
                <ChevronDown className="size-3.5" />
              </button>
            </h2>
            {open && group.modules.map(({ id, label }) => id === 'schedule' && !collapsed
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
