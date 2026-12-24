import type { ModuleId } from './types';

/** One grouping for the navigator, the workspace switcher, New Project and Settings. */
export const MODULE_PICKER_GROUPS = [
  {
    label: 'Develop',
    modules: [
      { id: 'overview', label: 'Overview' },
      { id: 'bible', label: 'Bible & brief' },
      { id: 'story', label: 'Story beats' },
      { id: 'script', label: 'Script' },
      { id: 'moodboard', label: 'Moodboard' },
    ],
  },
  {
    label: 'Shoot prep',
    modules: [
      { id: 'storyboard', label: 'Storyboard' },
      { id: 'shots', label: 'Shot list' },
    ],
  },
  {
    label: 'Production office',
    modules: [
      { id: 'documents', label: 'Production documents' },
      { id: 'locations', label: 'Locations & scouting' },
      { id: 'contacts', label: 'Crew, cast & contacts' },
      { id: 'budget', label: 'Budget' },
      { id: 'tasks', label: 'Task board' },
    ],
  },
  {
    label: 'Technical',
    modules: [
      { id: 'equipment', label: 'Gear & DMX' },
      { id: 'connections', label: 'Technical connections' },
      { id: 'power', label: 'Power' },
      { id: 'rigging', label: 'Rigging' },
      { id: 'logistics', label: 'Logistics' },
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
    label: 'Client work',
    modules: [
      { id: 'interviews', label: 'Interviews' },
      { id: 'delivery', label: 'Delivery & releases' },
    ],
  },
] as const satisfies ReadonlyArray<{ label: string; modules: ReadonlyArray<{ id: ModuleId; label: string }> }>;

/** Flat list of every pickable module, in group order. */
export type PickableModule = typeof MODULE_PICKER_GROUPS[number]['modules'][number];
export const PICKABLE_MODULES = MODULE_PICKER_GROUPS.flatMap<PickableModule>((group) => group.modules);
