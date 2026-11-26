import { useRef, useState, useSyncExternalStore } from 'react';
import { ChevronRight, Clapperboard, FileText, FolderOpen, Layers, LayoutGrid, PanelLeftClose, PanelLeftOpen, Printer } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { MODULE_PICKER_GROUPS, getPreset } from '../../domain/workspace';
import { SCHEDULE_VIEW_EVENT, readScheduleView, requestScheduleView, type ScheduleView } from '../../utils/uiPrefs';
import { ProductionOverview } from './ProductionOverview';
import { shortLabels, workspaceIcons } from './workspaceDestinations';

const scheduleDestinations = [
  ['stripboard', 'Schedule board'],
  ['callsheets', 'Call sheets'],
  ['calendar', 'Timeline'],
  ['oneliner', 'One-liner'],
  ['dood', 'Day out of days (DOOD)'],
  ['coverage', 'Coverage'],
  ['timereport', 'Time report'],
  ['dpr', 'Day report'],
] as const satisfies ReadonlyArray<readonly [ScheduleView, string]>;

function subscribeScheduleView(callback: () => void) {
  window.addEventListener(SCHEDULE_VIEW_EVENT, callback);
  return () => window.removeEventListener(SCHEDULE_VIEW_EVENT, callback);
}

/** Project-level navigation stays reachable even with the document panel closed. */
export function ProductionNavigator() {
  const { project, activeSetup, workspaceProfile, setActiveSetupId, isModuleVisible } = useFloorPlan();
  const { openDashboard, openExportModal, activeRightTab, setActiveRightTab, isRightPanelOpen, setRightPanelOpen } = useWorkspaceUI();
  const [overview, setOverview] = useState(false);
  const overviewTrigger = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const preset = getPreset(workspaceProfile.preset);
  const scheduleView = useSyncExternalStore(subscribeScheduleView, readScheduleView);
  function choose(id: RightTab) {
    setActiveRightTab(id);
    setRightPanelOpen(true);
    setOverview(false);
  }
  function link(id: RightTab, name: string) {
    const Icon = workspaceIcons[id];
    return <button key={id} className="studio-rail-link" title={name} aria-label={`Open ${name}`}
      aria-current={isRightPanelOpen && activeRightTab === id && id !== 'schedule' ? 'page' : undefined}
      onClick={() => choose(id)}>
      <Icon size={17} /><span>{name}</span>
    </button>;
  }
  const overviewButton = (
    <button ref={overviewTrigger} type="button" onClick={() => setOverview(true)} title="Production overview"
      className="studio-overview-trigger" aria-haspopup="dialog" aria-label="Production overview">
      <LayoutGrid size={17} /><span>Overview</span>
    </button>
  );
  return <>
    <nav aria-label="Production navigator" className={`studio-navigator ${collapsed ? 'studio-navigator-small' : ''}`}>
      <div className="studio-project-identity">
        <span className="studio-icon-tile"><Clapperboard size={18} /></span>
        <div className="min-w-0"><div className="studio-kicker">Production</div><div className="truncate text-sm font-semibold" title={project.title}>{project.title}</div></div>
      </div>
      {overviewButton}
      <div className="studio-context-line"><ChevronRight size={13} /><span className="truncate">{activeSetup.name}</span></div>
      <div className="studio-rail-content">
        <div className="studio-kicker px-2 pb-2" title={preset.label}>{preset.label}</div>
        {link('inspector', 'Floor plan')}
        {MODULE_PICKER_GROUPS.map(group => {
          const modules = group.modules.filter(module => isModuleVisible(module.id));
          if (!modules.length) return null;
          return <section key={group.label} aria-label={group.label} className="studio-rail-group">
            <h2 className="studio-kicker px-2 pb-1">{group.label}</h2>
            {modules.map(({ id, label }) => id === 'schedule' ? (
              <div key={id}>
                {scheduleDestinations.map(([view, name]) => (
                  <button key={view} className="studio-rail-link" title={name} aria-label={`Open ${name}`}
                    aria-current={isRightPanelOpen && activeRightTab === 'schedule' && scheduleView === view ? 'page' : undefined}
                    onClick={() => { requestScheduleView(view); choose('schedule'); }}>
                    <FileText size={16} /><span>{name}</span>
                  </button>
                ))}
              </div>
            ) : link(id, shortLabels[id] ?? label))}
          </section>;
        })}
        <div className="studio-setups">
          <div className="studio-kicker mb-2">Setups · {project.setups.length}</div>
          {project.setups.map(setup => (
            <button key={setup.id} className="studio-rail-link" title={setup.name}
              aria-current={setup.id === activeSetup.id ? 'true' : undefined}
              onClick={() => { if (setup.id !== activeSetup.id) setActiveSetupId(setup.id); choose('inspector'); }}>
              <Layers size={15} /><span className="truncate">{setup.name}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="studio-rail-footer">
        <button className="studio-rail-link" title="Project library" onClick={openDashboard}><FolderOpen size={17} /><span>Project library</span></button>
        <button className="studio-rail-link" title="Export & print" onClick={() => openExportModal()}><Printer size={17} /><span>Export &amp; print</span></button>
        <button className="studio-rail-link" aria-label={collapsed ? 'Expand production navigator' : 'Collapse production navigator'}
          onClick={() => setCollapsed(!collapsed)}>{collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}<span>Collapse</span></button>
      </div>
    </nav>
    {overview && <ProductionOverview onChoose={choose} onClose={() => {
      setOverview(false);
      overviewTrigger.current?.focus();
    }} />}
  </>;
}
