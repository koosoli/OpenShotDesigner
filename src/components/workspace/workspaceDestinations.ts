import {
  Anchor, Boxes, CalendarDays, ClipboardList, Coins, FileText, Film,
  Image, Images, KanbanSquare, ListOrdered, MapPin, Package,
  Sliders, Users, Zap,
} from 'lucide-react';
import type { RightTab } from '../../context/WorkspaceUIContext';
import type { WorkspacePresetId } from '../../domain/workspace/types';

export const workspaceIcons = {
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
export const shortLabels: Partial<Record<RightTab, string>> = {
  equipment: 'Gear', schedule: 'Schedule', tasks: 'Tasks', locations: 'Locations', contacts: 'Crew',
};

export function workspaceShortcuts(preset: WorkspacePresetId) {
  return presetShortcuts[preset] ?? defaultShortcuts;
}
