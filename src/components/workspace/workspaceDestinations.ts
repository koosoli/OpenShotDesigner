import type { ComponentType } from 'react';
import {
  Anchor, Boxes, CalendarDays, CalendarRange, ClipboardCheck, ClipboardList, Coins,
  FileCheck2, FileText, Film, Image, Images, KanbanSquare, ListOrdered, MapPin,
  Package, Sliders, Users, Zap,
} from 'lucide-react';
import { DoodIcon, StripboardIcon, TimeSheetIcon } from '../icons/ProductionIcons';
import type { RightTab } from '../../context/WorkspaceUIContext';
import type { WorkspacePresetId } from '../../domain/workspace/types';
import type { ScheduleView } from '../../utils/uiPrefs';

type DestinationIcon = ComponentType<{ className?: string }>;

/** At this width the left navigator is the navigation; below it, the panel's tab strip is. */
export const RAIL_QUERY = '(min-width: 1180px)';

export const workspaceIcons: Record<RightTab, DestinationIcon> = {
  inspector: Sliders, shots: Film, storyboard: Image, script: FileText, equipment: Boxes,
  schedule: CalendarDays, contacts: Users, logistics: Package, moodboard: Images,
  power: Zap, rigging: Anchor, tasks: KanbanSquare, budget: Coins, locations: MapPin,
  continuity: ClipboardList, run_of_show: ListOrdered,
};

/** The same views, icons and order as the Schedule's own switcher. */
export const scheduleDestinations: ReadonlyArray<{ view: ScheduleView; label: string; icon: DestinationIcon }> = [
  { view: 'stripboard', label: 'Schedule board', icon: StripboardIcon },
  { view: 'callsheets', label: 'Call sheets', icon: FileCheck2 },
  { view: 'calendar', label: 'Timeline', icon: CalendarRange },
  { view: 'oneliner', label: 'One-liner', icon: ListOrdered },
  { view: 'dood', label: 'Day out of days', icon: DoodIcon },
  { view: 'coverage', label: 'Coverage', icon: Users },
  { view: 'timereport', label: 'Time report', icon: TimeSheetIcon },
  { view: 'dpr', label: 'Day report', icon: ClipboardCheck },
];

const defaultShortcuts: RightTab[] = ['inspector', 'shots', 'storyboard', 'script', 'equipment'];
const presetShortcuts: Partial<Record<WorkspacePresetId, RightTab[]>> = {
  concert: ['inspector', 'run_of_show', 'equipment', 'power', 'shots'],
  broadcast: ['inspector', 'shots', 'run_of_show', 'equipment', 'schedule'],
  studio: ['inspector', 'shots', 'equipment', 'run_of_show'],
  interview: ['inspector', 'shots', 'locations', 'equipment'],
  photo: ['inspector', 'moodboard', 'equipment', 'locations'],
};
export const shortLabels: Partial<Record<RightTab, string>> = {
  equipment: 'Gear', schedule: 'Schedule', tasks: 'Tasks', locations: 'Locations', contacts: 'Crew',
};

export function workspaceShortcuts(preset: WorkspacePresetId) {
  return presetShortcuts[preset] ?? defaultShortcuts;
}
