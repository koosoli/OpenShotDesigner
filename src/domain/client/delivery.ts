/** Deliverables of client work (schema v57): presets, dates, durations and writes. */
import type { Project } from '../../types';
import type { CommandResult } from '../commands/types';
import { setProjectSectionCommand } from '../commands/projectSection';
import { createId } from '../ids';
import type { Deliverable, DeliverableStatus } from './types';

export const DELIVERABLE_STATUSES: ReadonlyArray<{ id: DeliverableStatus; label: string }> = [
  { id: 'todo', label: 'To do' },
  { id: 'editing', label: 'Editing' },
  { id: 'review', label: 'In review' },
  { id: 'approved', label: 'Approved' },
  { id: 'delivered', label: 'Delivered' },
];

export const ASPECTS = ['16:9', '9:16', '1:1', '4:5'] as const;

export const DELIVERABLE_PRESETS = [
  { id: 'master', label: 'Master', values: { title: 'Master', aspect: '16:9' } },
  { id: 'vertical', label: 'Vertical cutdown', values: { title: 'Vertical cutdown', aspect: '9:16', durationSeconds: 30 } },
  { id: 'subtitled', label: 'Subtitled', values: { title: 'Subtitled version', aspect: '16:9' } },
  { id: 'teaser', label: 'Teaser', values: { title: 'Teaser', aspect: '16:9', durationSeconds: 15 } },
] as const;

export const newDeliverable = (values: Partial<Omit<Deliverable, 'id'>> = {}): Deliverable => ({
  title: '',
  status: 'todo',
  ...values,
  id: createId('deliverable'),
});

/** A copy to work on: same spec and date, but none of the original's progress. */
export const duplicateDeliverable = (source: Deliverable): Deliverable => ({
  ...source,
  id: createId('deliverable'),
  title: source.title ? `${source.title} copy` : '',
  status: 'todo',
});

/** Local calendar day as YYYY-MM-DD (not the UTC day of toISOString). */
export const localIsoDate = (date: Date = new Date()): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Due today is not overdue yet; approved but not delivered still is. */
export const isOverdue = (item: Deliverable, today: string = localIsoDate()): boolean =>
  !!item.dueDate && item.status !== 'delivered' && item.dueDate < today;

/** Accepts "90", "1:30" or "1:02:03". Returns undefined for blank or unreadable text. */
export const parseDuration = (text: string): number | undefined => {
  const parts = text.trim().split(':');
  if (parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) return undefined;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
};

export const formatDuration = (seconds: number | undefined): string => {
  if (seconds === undefined) return '';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

export const countByStatus = (items: Deliverable[]): Record<DeliverableStatus, number> => {
  const counts: Record<DeliverableStatus, number> = { todo: 0, editing: 0, review: 0, approved: 0, delivered: 0 };
  for (const item of items) counts[item.status] += 1;
  return counts;
};

const write = (project: Project, deliverables: Deliverable[], description: string): CommandResult =>
  setProjectSectionCommand(project, { sections: { deliverables }, description });

export const addDeliverableCommand = (project: Project, input: { item: Deliverable }): CommandResult =>
  write(project, [...(project.deliverables ?? []), input.item], 'Add deliverable');

export const updateDeliverableCommand = (
  project: Project,
  input: { id: string; patch: Partial<Omit<Deliverable, 'id'>> },
): CommandResult =>
  write(project, (project.deliverables ?? []).map((item) => (item.id === input.id ? { ...item, ...input.patch } : item)), 'Edit deliverable');

export const removeDeliverableCommand = (project: Project, input: { id: string }): CommandResult =>
  write(project, (project.deliverables ?? []).filter((item) => item.id !== input.id), 'Delete deliverable');
