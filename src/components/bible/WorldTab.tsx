import React from 'react';
import { ArrowDown, ArrowUp, Globe, Plus, Trash2 } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import type { WorldNote } from '../../domain/client/types';
import { createId } from '../../domain/ids';
import { EmptyState } from '../common/EmptyState';
import { useDialogs } from '../dialog/DialogProvider';
import { button, Field, primaryButton } from './fields';
import { useBibleWrites } from './useBibleWrites';

export const WorldTab: React.FC = () => {
  const { project } = useFloorPlan();
  const { confirm } = useDialogs();
  const { write } = useBibleWrites();
  const notes = project.worldNotes ?? [];

  const save = (change: (current: WorldNote[]) => WorldNote[], description: string) =>
    write((latest) => ({ worldNotes: change(latest.worldNotes ?? []) }), description);
  const add = () => save((current) => [...current, { id: createId('world'), title: '', body: '' }], 'Add world note');
  const edit = (id: string, patch: Partial<WorldNote>) =>
    save((current) => current.map((note) => (note.id === id ? { ...note, ...patch } : note)), 'Edit world note');
  const move = (index: number, by: number) => save((current) => {
    const next = [...current];
    const [note] = next.splice(index, 1);
    next.splice(index + by, 0, note);
    return next;
  }, 'Reorder world notes');

  const remove = async (note: WorldNote) => {
    if ((note.title || note.body) && !(await confirm({ title: 'Delete note?', message: `Delete "${note.title || 'Untitled note'}"?`, confirmLabel: 'Delete', danger: true }))) return;
    save((current) => current.filter((item) => item.id !== note.id), 'Delete world note');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-3 p-4">
      {notes.length === 0 ? (
        <EmptyState icon={<Globe className="size-6" />} title="Set the rules of the world" offerExamples={false} action={{ label: 'Add note', onClick: add }}>
          Period, tone, visual rules, how things work. Anything every department should agree on.
        </EmptyState>
      ) : (
        <>
          <button type="button" className={primaryButton} onClick={add}><Plus className="size-3.5" /> Add note</button>
          {notes.map((note, index) => (
            <section key={note.id} aria-label={note.title || 'Untitled note'} className="space-y-2 rounded-xl border border-line-strong p-3">
              <Field label="Title" value={note.title} onCommit={(title) => edit(note.id, { title })} />
              <Field label="Note" rows={4} value={note.body} onCommit={(body) => edit(note.id, { body })} />
              <div className="flex justify-end gap-1.5">
                <button type="button" className={button} aria-label="Move note up" disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp className="size-3.5" /></button>
                <button type="button" className={button} aria-label="Move note down" disabled={index === notes.length - 1} onClick={() => move(index, 1)}><ArrowDown className="size-3.5" /></button>
                <button type="button" className={button} onClick={() => void remove(note)}><Trash2 className="size-3.5" /> Delete</button>
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
};
