import type { ModuleId } from './types';

/** Shared by the workspace switcher, New Project and Settings. */
export const MODULE_PICKER_GROUPS = [
  {
    label: 'Create',
    modules: [
      { id: 'shots', label: 'Shot list' },
      { id: 'storyboard', label: 'Storyboard' },
      { id: 'script', label: 'Script' },
      { id: 'moodboard', label: 'Moodboard' },
    ],
  },
  {
    label: 'Plan',
    modules: [{ id: 'locations', label: 'Locations & scouting' }],
  },
  {
    label: 'Production office',
    modules: [
      { id: 'contacts', label: 'Crew, cast & contacts' },
      { id: 'budget', label: 'Budget' },
      { id: 'tasks', label: 'Task board' },
    ],
  },
  {
    label: 'Technical',
    modules: [
      { id: 'equipment', label: 'Gear & DMX' },
      { id: 'power', label: 'Power' },
      { id: 'rigging', label: 'Rigging' },
    ],
  },
  {
    label: 'Schedule',
    modules: [
      { id: 'schedule', label: 'Schedule, call sheets & time reports' },
      { id: 'run_of_show', label: 'Run of show' },
      { id: 'continuity', label: 'Continuity' },
    ],
  },
  {
    label: 'Logistics',
    modules: [
      { id: 'logistics', label: 'Logistics' },
    ],
  },
] as const satisfies ReadonlyArray<{ label: string; modules: ReadonlyArray<{ id: ModuleId; label: string }> }>;

/** Flat list of every pickable module, in group order. */
export type PickableModule = typeof MODULE_PICKER_GROUPS[number]['modules'][number];
export const PICKABLE_MODULES = MODULE_PICKER_GROUPS.flatMap<PickableModule>((group) => group.modules);
