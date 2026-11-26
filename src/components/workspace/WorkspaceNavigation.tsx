import { useCallback, useRef, useState } from 'react';
import {
  Anchor, Boxes, CalendarDays, ChevronDown, ClipboardList, Coins, FileText, Film,
  Image, Images, KanbanSquare, LayoutGrid, ListOrdered, MapPin, Package, Pin,
  PinOff, Sliders, Users, Zap,
} from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { MODULE_PICKER_GROUPS } from '../../domain/workspace';
import type { WorkspacePresetId } from '../../domain/workspace/types';
import { readPinnedModules, savePinnedModules } from '../../domain/workspace/localPrefs';
import { useDismiss } from '../common/useDismiss';

const icons = {
  inspector: Sliders, shots: Film, storyboard: Image, script: FileText, equipment: Boxes,
  schedule: CalendarDays, contacts: Users, logistics: Package, moodboard: Images,
  power: Zap, rigging: Anchor, tasks: KanbanSquare, budget: Coins, locations: MapPin,
  continuity: ClipboardList, run_of_show: ListOrdered,
} satisfies Record<RightTab, typeof Film>;

const defaultShortcuts: RightTab[] = ['inspector', 'shots', 'storyboard', 'script', 'equipment'];
const presetShortcuts: Partial<Record<WorkspacePresetId, RightTab[]>> = {
  concert: ['inspector', 'run_of_show', 'equipment', 'power', 'shots'],
  broadcast: ['inspector', 'shots', 'run_of_show', 'equipment', 'schedule'],
  studio: ['inspector', 'shots', 'equipment', 'run_of_show'],
  interview: ['inspector', 'shots', 'locations', 'equipment'],
  photo: ['inspector', 'moodboard', 'equipment', 'locations'],
};
const shortLabels: Partial<Record<RightTab, string>> = {
  equipment: 'Gear', schedule: 'Schedule', tasks: 'Tasks', locations: 'Locations', contacts: 'Crew',
};

export function WorkspaceNavigation({ shotCount, gearCount }: { shotCount: number; gearCount: number }) {
  const { activeRightTab, setActiveRightTab } = useWorkspaceUI();
  const { isModuleVisible, selectedElementIds, workspaceProfile, project } = useFloorPlan();
  const shortcuts = presetShortcuts[workspaceProfile.preset] ?? defaultShortcuts;
  const [open, setOpen] = useState(false);
  const [pins, setPins] = useState(readPinnedModules);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useDismiss(open, useCallback(() => setOpen(false), []), menu);

  const groups = MODULE_PICKER_GROUPS.map(group => ({
    label: group.label,
    modules: group.modules.filter(module => isModuleVisible(module.id)),
  }));
  const destinations = [
    { id: 'inspector' as const, label: 'Inspector' },
    ...groups.flatMap(group => group.modules),
  ];
  const visibleShortcuts = [...shortcuts, ...pins.filter(pin => !shortcuts.some(id => id === pin))]
    .flatMap(id => destinations.filter(module => module.id === id));
  const hasMenu = destinations.some(module => !shortcuts.includes(module.id));
  const active = destinations.find(module => module.id === activeRightTab);
  const menuLabel = active && !visibleShortcuts.some(module => module.id === active.id)
    ? shortLabels[active.id] ?? active.label
    : 'Workspaces';
  const counts: Partial<Record<RightTab, number>> = {
    shots: shotCount, equipment: gearCount, contacts: project.people?.length || undefined,
    tasks: project.tasks?.length || undefined,
  };

  function togglePin(id: RightTab) {
    const next = pins.includes(id) ? pins.filter(pin => pin !== id) : [...pins, id];
    setPins(next);
    savePinnedModules(next);
  }

  return (
    <nav aria-label="Workspace modules" className="flex min-w-0 items-center gap-1 border-b border-line bg-surface px-2 py-1">
      {hasMenu && (
        <div ref={menu} className="relative shrink-0" onKeyDown={event => {
          if (event.key === 'Escape' && open) trigger.current?.focus();
        }}>
          <button ref={trigger} type="button" aria-label={`Production modules: ${menuLabel}`}
            aria-expanded={open} aria-controls={open ? 'workspace-destinations' : undefined}
            onClick={() => setOpen(!open)}
            className="flex min-h-10 items-center gap-1 rounded-md bg-surface-muted px-2 text-xs font-semibold text-ink">
            <LayoutGrid size={15} /> {menuLabel} <ChevronDown size={13} />
          </button>
          {open && (
            <div id="workspace-destinations" className="absolute left-0 top-full z-50 mt-1 max-h-[65dvh] w-64 overflow-y-auto rounded-lg border border-line bg-surface p-2 shadow-xl max-sm:fixed max-sm:inset-x-2 max-sm:bottom-2 max-sm:top-auto max-sm:w-auto">
              {groups.map(group => {
                const modules = group.modules.filter(module => !shortcuts.includes(module.id));
                if (!modules.length) return null;
                return <section key={group.label} aria-label={group.label}>
                  <h2 className="px-2 pb-1 pt-2 text-xs font-semibold text-ink-muted">{group.label}</h2>
                  {modules.map(({ id, label }) => {
                    const Icon = icons[id];
                    const pinned = pins.includes(id);
                    const name = shortLabels[id] ?? label;
                    return <div key={id} className="flex gap-1">
                      <button type="button" aria-current={id === activeRightTab ? 'page' : undefined}
                        className="flex min-h-10 flex-1 items-center gap-2 rounded px-2 text-left text-sm text-ink hover:bg-surface-hover aria-[current=page]:bg-accent-soft"
                        onClick={() => { setActiveRightTab(id); setOpen(false); trigger.current?.focus(); }}>
                        <Icon size={16} /> {name}
                      </button>
                      <button type="button" aria-label={`${pinned ? 'Unpin' : 'Pin'} ${name} ${pinned ? 'from' : 'to'} the tab strip`}
                        aria-pressed={pinned} onClick={() => togglePin(id)}
                        className="grid w-10 place-items-center rounded text-ink-muted hover:bg-surface-hover">
                        {pinned ? <PinOff size={14} /> : <Pin size={14} />}
                      </button>
                    </div>;
                  })}
                </section>;
              })}
            </div>
          )}
        </div>
      )}
      <div className="flex min-w-0 gap-1 overflow-x-auto">
        {visibleShortcuts.map(({ id, label }) => {
          const Icon = icons[id];
          const name = shortLabels[id] ?? label;
          return <button key={id} type="button" id={`tab-${id}`} aria-label={name}
            aria-current={id === activeRightTab ? 'page' : undefined} onClick={() => setActiveRightTab(id)}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-ink-muted hover:bg-surface-hover aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent-ink">
            <Icon size={15} /> {name}
            {counts[id] !== undefined && <span className="text-[10px] tabular-nums">{counts[id]}</span>}
            {id === 'inspector' && selectedElementIds.length > 0 && <span className="size-1.5 rounded-full bg-accent" />}
          </button>;
        })}
      </div>
    </nav>
  );
}
