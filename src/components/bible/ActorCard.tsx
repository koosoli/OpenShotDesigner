import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { patchPersonCommand } from '../../domain/commands/collections';
import type { Person } from '../../domain/people/types';
import { HeadshotField } from '../contacts/HeadshotField';
import { button, Field, heading } from './fields';
import { useBibleWrites } from './useBibleWrites';

/** The cast actor's own facts, written straight to their contact record. */
export const ActorCard: React.FC<{ person: Person }> = ({ person }) => {
  const { theme, openRecord } = useWorkspaceUI();
  const { run } = useBibleWrites();
  const patch = (updates: Partial<Person>) =>
    run(patchPersonCommand, { personId: person.id, updates }, 'people');
  const text = (key: 'age' | 'phone' | 'email' | 'notes') => (value: string) => patch({ [key]: value.trim() || undefined });

  return (
    <section aria-label="Actor" className="space-y-3 rounded-xl border border-line bg-surface-sunken p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className={`${heading} mr-auto`}>Actor · same record as in Crew</h4>
        <button type="button" className={button} onClick={() => openRecord({ kind: 'person', id: person.id })}>Open in Crew <ArrowRight className="size-3.5" /></button>
      </div>
      <HeadshotField
        draft={person}
        reframe={false}
        isLight={theme === 'light'}
        onChange={(next) => patch({ headshotAssetId: next.headshotAssetId, headshotFraming: next.headshotFraming })}
      />
      <div className="grid gap-3 @lg:grid-cols-[minmax(0,1fr)_6rem]">
        <Field label="Actor name" value={person.displayName} onCommit={(name) => { if (name.trim()) patch({ displayName: name.trim() }); }} />
        <Field label="Actor age" value={person.age} onCommit={text('age')} />
      </div>
      <div className="grid gap-3 @lg:grid-cols-2">
        <Field label="Work phone" value={person.phone} onCommit={text('phone')} />
        <Field label="Email" value={person.email} onCommit={text('email')} />
      </div>
      <Field label="Actor notes" rows={2} value={person.notes} onCommit={text('notes')} />
    </section>
  );
};
