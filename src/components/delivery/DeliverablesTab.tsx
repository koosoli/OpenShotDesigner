import React, { useState } from 'react';
import { Copy, PackageCheck, Plus, Trash2 } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import {
  addDeliverableCommand, ASPECTS, countByStatus, DELIVERABLE_PRESETS, DELIVERABLE_STATUSES, duplicateDeliverable,
  formatDuration, isOverdue, localIsoDate, newDeliverable, parseDuration, removeDeliverableCommand, updateDeliverableCommand,
} from '../../domain/client/delivery';
import type { Deliverable, DeliverableStatus } from '../../domain/client/types';
import { EmptyState } from '../common/EmptyState';
import { buttonClass, Field, inputClass, primaryButtonClass, TextField } from './shared';

const CUSTOM = 'custom';

export const DeliverablesTab: React.FC = () => {
  const { project, runCommand } = useFloorPlan();
  const [filter, setFilter] = useState<DeliverableStatus | 'all'>('all');
  const items = project.deliverables ?? [];
  const counts = countByStatus(items);
  const today = localIsoDate();
  const overdue = items.filter((item) => isOverdue(item, today)).length;
  const shown = items.filter((item) => filter === 'all' || item.status === filter);

  const add = (item: Deliverable) => {
    runCommand(addDeliverableCommand, { item }, { domain: 'project' });
    setFilter('all');
  };
  const update = (id: string, patch: Partial<Deliverable>) =>
    runCommand(updateDeliverableCommand, { id, patch }, { domain: 'project' });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={primaryButtonClass} onClick={() => add(newDeliverable())}>
          <Plus className="size-3.5" /> Add deliverable
        </button>
        {DELIVERABLE_PRESETS.map((preset) => (
          <button key={preset.id} type="button" className={buttonClass} onClick={() => add(newDeliverable(preset.values))}>
            {preset.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<PackageCheck className="size-6" />} title="What will you hand over?" offerExamples={false}>
          List every version the client gets, with its format, length, due date and where it stands.
        </EmptyState>
      ) : (
        <>
          <div role="group" aria-label="Filter by status" className="flex flex-wrap items-center gap-1.5">
            {[{ id: 'all' as const, label: 'All' }, ...DELIVERABLE_STATUSES].map((status) => (
              <button
                key={status.id}
                type="button"
                aria-pressed={filter === status.id}
                onClick={() => setFilter(status.id)}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${filter === status.id ? 'border-accent bg-accent text-white' : 'border-line text-ink-muted hover:bg-surface-sunken'}`}
              >
                {status.label} <span className="tabular-nums">{status.id === 'all' ? items.length : counts[status.id]}</span>
              </button>
            ))}
            {overdue > 0 && <span role="status" className="text-xs font-semibold text-rose-600">{overdue} overdue</span>}
          </div>

          {shown.length === 0 && <p className="text-xs text-ink-muted">Nothing with this status.</p>}
          <ul className="flex flex-col gap-3">
            {shown.map((item) => {
              const late = isOverdue(item, today);
              const custom = item.aspect !== undefined && !ASPECTS.some((aspect) => aspect === item.aspect);
              const name = item.title || 'untitled deliverable';
              return (
                <li key={item.id} aria-label={name} className={`rounded-xl border bg-surface p-3 ${late ? 'border-rose-500' : 'border-line'}`}>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
                    <TextField label="Title" className="col-span-2 md:col-span-4" value={item.title} placeholder="Deliverable title" onCommit={(title) => update(item.id, { title })} />
                    <Field label="Status" className="col-span-2">
                      <select className={inputClass} value={item.status} onChange={(event) => update(item.id, { status: event.target.value as DeliverableStatus })}>
                        {DELIVERABLE_STATUSES.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}
                      </select>
                    </Field>
                    <Field label="Aspect">
                      <select
                        className={inputClass}
                        value={custom ? CUSTOM : item.aspect ?? ''}
                        onChange={(event) => update(item.id, { aspect: event.target.value === CUSTOM ? '' : event.target.value || undefined })}
                      >
                        <option value="">Not set</option>
                        {ASPECTS.map((aspect) => <option key={aspect} value={aspect}>{aspect}</option>)}
                        <option value={CUSTOM}>Custom</option>
                      </select>
                    </Field>
                    {custom && <TextField label="Custom aspect" value={item.aspect ?? ''} placeholder="2.39:1" onCommit={(aspect) => update(item.id, { aspect })} />}
                    <TextField
                      label="Duration"
                      value={formatDuration(item.durationSeconds)}
                      placeholder="m:ss"
                      onCommit={(text) => {
                        const durationSeconds = parseDuration(text);
                        if (durationSeconds !== undefined || !text.trim()) update(item.id, { durationSeconds });
                      }}
                    />
                    <TextField label="Version" value={item.version ?? ''} placeholder="v1" onCommit={(version) => update(item.id, { version })} />
                    <Field label={late ? 'Due date (overdue)' : 'Due date'}>
                      <input type="date" className={`${inputClass} ${late ? 'border-rose-500 text-rose-600' : ''}`} value={item.dueDate ?? ''} onChange={(event) => update(item.id, { dueDate: event.target.value || undefined })} />
                    </Field>
                    <TextField label="Notes" multiline className="col-span-2 md:col-span-6" value={item.notes ?? ''} onCommit={(notes) => update(item.id, { notes })} />
                  </div>
                  <div className="mt-2 flex justify-end gap-2">
                    <button type="button" className={buttonClass} aria-label={`Duplicate ${name}`} onClick={() => add(duplicateDeliverable(item))}>
                      <Copy className="size-3.5" /> Duplicate
                    </button>
                    <button type="button" className={buttonClass} aria-label={`Delete ${name}`} onClick={() => runCommand(removeDeliverableCommand, { id: item.id }, { domain: 'project' })}>
                      <Trash2 className="size-3.5" /> Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
};
