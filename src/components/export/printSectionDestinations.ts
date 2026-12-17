import type { RightTab } from '../../context/WorkspaceUIContext';
import type { BuiltInPrintSection } from '../../domain/printing/productionFolder';
import type { ScheduleView } from '../../utils/uiPrefs';

export const printSectionDestination: Partial<Record<BuiltInPrintSection, { workspace: RightTab; schedule?: ScheduleView }>> = {
  floorplan: { workspace: 'inspector' },
  shotlist: { workspace: 'shots' },
  storyboard: { workspace: 'storyboard' },
  linedscript: { workspace: 'script' },
  avscript: { workspace: 'script' },
  sides: { workspace: 'script' },
  scriptreports: { workspace: 'script' },
  calendar: { workspace: 'schedule', schedule: 'calendar' },
  callsheets: { workspace: 'schedule', schedule: 'callsheets' },
  shootingschedule: { workspace: 'schedule', schedule: 'oneliner' },
  locationreport: { workspace: 'locations' },
  budgetreport: { workspace: 'budget' },
  taskreport: { workspace: 'tasks' },
  stripboard: { workspace: 'schedule', schedule: 'stripboard' },
  coverage: { workspace: 'schedule', schedule: 'coverage' },
  dailyprogress: { workspace: 'schedule', schedule: 'dpr' },
  equipment: { workspace: 'equipment' },
  dmx: { workspace: 'equipment' },
  connections: { workspace: 'connections' },
  power: { workspace: 'power' },
  rigging: { workspace: 'rigging' },
  logistics: { workspace: 'logistics' },
  runofshow: { workspace: 'run_of_show' },
  continuity: { workspace: 'continuity' },
  camerareport: { workspace: 'continuity' },
  soundreport: { workspace: 'continuity' },
  moodboard: { workspace: 'moodboard' },
  crew: { workspace: 'contacts' },
};
