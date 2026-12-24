import React, { useState } from 'react';
import { FileText, Globe, Link2, MapPin, User, Users } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { isClientProject } from '../../domain/client/bibleBrief';
import { BriefTab } from './BriefTab';
import { CharactersTab } from './CharactersTab';
import { LocationsTab, PeopleTab } from './DirectoryTabs';
import { LinksTab } from './LinksTab';
import { WorldTab } from './WorldTab';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';

const TABS = {
  characters: { label: 'Characters', icon: User, Content: CharactersTab },
  brief: { label: 'Brief', icon: FileText, Content: BriefTab },
  world: { label: 'World', icon: Globe, Content: WorldTab },
  locations: { label: 'Locations', icon: MapPin, Content: LocationsTab },
  people: { label: 'People', icon: Users, Content: PeopleTab },
  links: { label: 'Files & links', icon: Link2, Content: LinksTab },
} as const;
type TabId = keyof typeof TABS;

export const BiblePanel: React.FC = () => {
  const { project } = useFloorPlan();
  const order: TabId[] = isClientProject(project.projectType)
    ? ['brief', 'characters', 'world', 'locations', 'people', 'links']
    : ['characters', 'brief', 'world', 'locations', 'people', 'links'];
  const { openExportModal, recordFocus } = useWorkspaceUI();
  const [chosen, setChosen] = useState<TabId | null>(recordFocus?.kind === 'character' ? 'characters' : null);
  const active = chosen ?? order[0];
  const { Content } = TABS[active];

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const index = order.indexOf(active);
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: order.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    const id = order[(next + order.length) % order.length];
    setChosen(id);
    event.currentTarget.querySelector<HTMLButtonElement>(`#bible-tab-${id}`)?.focus();
  };

  return (
    <div className="@container flex h-full min-h-0 flex-col bg-surface text-ink">
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2">
      <div role="tablist" tabIndex={-1} aria-label="Bible sections" onKeyDown={onKeyDown} className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
        {order.map((id) => {
          const { label, icon: Icon } = TABS[id];
          const selected = id === active;
          return (
            <button
              key={id}
              id={`bible-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="bible-tabpanel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setChosen(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${selected ? 'bg-accent-soft text-accent-ink' : 'text-ink-muted hover:bg-surface-hover'}`}
            >
              <Icon className="size-3.5" /> {label}
            </button>
          );
        })}
      </div>
      <PdfExportButton onClick={() => openExportModal(active === 'brief' ? 'brief' : 'bible')} title={active === 'brief' ? 'Print the brief' : 'Print the bible'} />
      </div>
      {/* Keyed by project so drafts and selection never carry across projects. */}
      <div key={project.id} id="bible-tabpanel" role="tabpanel" aria-labelledby={`bible-tab-${active}`} className="min-h-0 flex-1 overflow-auto">
        <Content />
      </div>
    </div>
  );
};
