import type { ComponentType } from 'react';
import {
  Anchor, Boxes, Cable, CalendarDays, CalendarRange, ClipboardCheck, ClipboardList, Coins,
  FileCheck2, FileText, Waypoints, LayoutDashboard, BookOpen, MessageSquareQuote, PackageCheck, Film, Image, Images, KanbanSquare, ListOrdered, MapPin,
  NotebookPen, Package, ShieldCheck, Sliders, Users, Zap,
} from 'lucide-react';
import { DoodIcon, StripboardIcon, TimeSheetIcon } from '../icons/ProductionIcons';
import type { RightTab } from '../../context/WorkspaceUIContext';
import type { ScheduleView } from '../../utils/uiPrefs';

type DestinationIcon = ComponentType<{ className?: string }>;

/** At this width the left navigator is the navigation; below it, the panel's tab strip is. */
export const RAIL_QUERY = '(min-width: 1180px)';

export const workspaceIcons: Record<RightTab, DestinationIcon> = {
  overview: LayoutDashboard, bible: BookOpen, interviews: MessageSquareQuote, delivery: PackageCheck,
  story: Waypoints, inspector: Sliders, shots: Film, storyboard: Image, script: FileText, equipment: Boxes,
  documents: NotebookPen, schedule: CalendarDays, contacts: Users, logistics: Package, moodboard: Images,
  power: Zap, rigging: Anchor, tasks: KanbanSquare, budget: Coins, locations: MapPin,
  continuity: ClipboardList, run_of_show: ListOrdered, connections: Cable, permissions: ShieldCheck,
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

/** The tabs always on the panel's strip; the rest are in its Workspaces menu. */
export const tabShortcuts: RightTab[] = ['overview', 'inspector', 'shots', 'storyboard', 'script', 'equipment'];
export const shortLabels: Partial<Record<RightTab, string>> = {
  documents: 'Documents', equipment: 'Gear', schedule: 'Schedule', tasks: 'Tasks', locations: 'Locations', contacts: 'Crew',
};
