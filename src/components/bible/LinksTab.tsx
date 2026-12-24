import React, { useState } from 'react';
import { ExternalLink, Link2, Plus, Trash2 } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { safeLinkUrl } from '../../domain/client/bibleLinks';
import type { ReferenceLink } from '../../domain/client/types';
import { createId } from '../../domain/ids';
import { useDialogs } from '../dialog/DialogProvider';
import { button, control, Field, heading, primaryButton } from './fields';
import { useBibleWrites } from './useBibleWrites';

const INVALID = 'Use a web address (http or https) or an email address.';

export const LinksTab: React.FC = () => {
  const { project } = useFloorPlan();
  const { confirm, notice } = useDialogs();
  const { write } = useBibleWrites();
  const links = project.referenceLinks ?? [];
  const [error, setError] = useState('');

  const save = (change: (current: ReferenceLink[]) => ReferenceLink[], description: string) =>
    write((latest) => ({ referenceLinks: change(latest.referenceLinks ?? []) }), description);
  const edit = (id: string, patch: Partial<ReferenceLink>) =>
    save((current) => current.map((link) => (link.id === id ? { ...link, ...patch } : link)), 'Edit link');

  const add = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const url = safeLinkUrl(String(data.get('url')));
    if (!url) {
      setError(INVALID);
      return;
    }
    const title = String(data.get('title')).trim() || url.replace(/^(https?:\/\/|mailto:)/, '');
    const note = String(data.get('note')).trim();
    save((current) => [...current, { id: createId('link'), title, url, ...(note ? { note } : {}) }], `Add link ${title}`);
    setError('');
    form.reset();
  };

  const editUrl = (id: string, value: string) => {
    const url = safeLinkUrl(value);
    if (url) edit(id, { url });
    else void notice({ title: 'Link not changed', message: INVALID });
  };

  const remove = async (link: ReferenceLink) => {
    if (!(await confirm({ title: 'Remove link?', message: `Remove "${link.title}"?`, confirmLabel: 'Remove', danger: true }))) return;
    save((current) => current.filter((item) => item.id !== link.id), `Remove link ${link.title}`);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-3 p-4">
      <form onSubmit={add} aria-label="Add link" className="grid gap-2 rounded-xl border border-line-strong bg-surface-sunken p-3 @lg:grid-cols-2">
        <label><span className={heading}>Address</span><input name="url" required placeholder="drive.example.com/folder" className={`${control} mt-1`} aria-invalid={!!error} /></label>
        <label><span className={heading}>Title</span><input name="title" className={`${control} mt-1`} /></label>
        <label className="@lg:col-span-2"><span className={heading}>Note</span><input name="note" className={`${control} mt-1`} /></label>
        {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400 @lg:col-span-2">{error}</p>}
        <div><button type="submit" className={primaryButton}><Plus className="size-3.5" /> Add link</button></div>
      </form>

      {links.length === 0 && (
        <p className="flex items-center gap-2 text-sm text-ink-muted"><Link2 className="size-4 shrink-0" /> Keep cloud folders, references and contacts for this project here.</p>
      )}
      {links.map((link) => {
        const url = safeLinkUrl(link.url);
        return (
          <section key={link.id} aria-label={link.title} className="space-y-2 rounded-xl border border-line p-3">
            <div className="grid gap-2 @lg:grid-cols-2">
              <Field label="Title" value={link.title} onCommit={(title) => edit(link.id, { title })} />
              <Field label="Address" value={link.url} onCommit={(value) => editUrl(link.id, value)} />
            </div>
            <Field label="Note" value={link.note} onCommit={(note) => edit(link.id, { note })} />
            <div className="flex flex-wrap items-center gap-2">
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer" className={button}><ExternalLink className="size-3.5" /> Open<span className="sr-only"> {link.title}</span></a>
              ) : (
                <span className="text-xs text-rose-600 dark:text-rose-400">This address cannot be opened safely.</span>
              )}
              <button type="button" className={`${button} ml-auto`} onClick={() => void remove(link)}><Trash2 className="size-3.5" /> Remove</button>
            </div>
          </section>
        );
      })}
    </div>
  );
};
