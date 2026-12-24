import { describe, expect, it } from 'vitest';
import type { Project } from '../../../types';
import {
  countByStatus, duplicateDeliverable, formatDuration, isOverdue, localIsoDate, newDeliverable, parseDuration,
  updateDeliverableCommand,
} from '../delivery';

describe('deliverables', () => {
  it('flags only undelivered work past its date', () => {
    const item = newDeliverable({ dueDate: '2026-03-01', status: 'approved' });
    expect(isOverdue(item, '2026-03-02')).toBe(true);
    expect(isOverdue(item, '2026-03-01')).toBe(false);
    expect(isOverdue({ ...item, status: 'delivered' }, '2026-03-02')).toBe(false);
    expect(localIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('parses and formats durations', () => {
    expect(parseDuration('90')).toBe(90);
    expect(parseDuration('1:02:03')).toBe(3723);
    expect(parseDuration('')).toBeUndefined();
    expect(parseDuration('abc')).toBeUndefined();
    expect(formatDuration(90)).toBe('1:30');
    expect(formatDuration(3723)).toBe('1:02:03');
  });

  it('duplicates without progress, edits by id and counts', () => {
    const item = newDeliverable({ title: 'Master', status: 'delivered' });
    const copy = duplicateDeliverable(item);
    expect(copy).toMatchObject({ title: 'Master copy', status: 'todo' });
    expect(copy.id).not.toBe(item.id);
    const project = { deliverables: [item, copy] } as Project;
    const next = updateDeliverableCommand(project, { id: copy.id, patch: { status: 'review' } }).project;
    expect(countByStatus(next.deliverables!)).toMatchObject({ delivered: 1, review: 1, todo: 0 });
  });
});
