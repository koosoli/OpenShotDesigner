import { useRef, useState } from 'react';
import { ChevronRight, Clapperboard, FolderOpen, Layers, LayoutGrid, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { getPreset, PICKABLE_MODULES } from '../../domain/workspace';
import { ProductionOverview } from './ProductionOverview';
import { shortLabels, workspaceIcons, workspaceShortcuts } from './workspaceDestinations';

/** Project-level navigation stays reachable even with the document panel closed. */
export function ProductionNavigator() {
  const { project, activeSetup, workspaceProfile, setActiveSetupId, isModuleVisible } = useFloorPlan();
  const { openDashboard, activeRightTab, setActiveRightTab, isRightPanelOpen, setRightPanelOpen } = useWorkspaceUI();
  const [overview, setOverview] = useState(false);
  const overviewTrigger = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const preset = getPreset(workspaceProfile.preset);
  function choose(id: RightTab) {
    setActiveRightTab(id);
    setRightPanelOpen(true);
    setOverview(false);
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
        {workspaceShortcuts(preset.id).filter(id => id === 'inspector' || isModuleVisible(id)).map(id => {
          const Icon = workspaceIcons[id];
          const name = id === 'inspector' ? 'Floor plan' : shortLabels[id] ?? PICKABLE_MODULES.find(item => item.id === id)?.label;
          return <button key={id} className="studio-rail-link" title={name} aria-label={`Open ${name} workspace`}
            aria-current={isRightPanelOpen && activeRightTab === id ? 'page' : undefined} onClick={() => choose(id)}>
            <Icon size={17} /><span>{name}</span>
          </button>;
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
