import React, { useState } from 'react';
import { ExternalLink, Link2, Plus, Trash2 } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { safeLinkUrl } from '../../domain/client/bibleLinks';
import type { ReferenceLink } from '../../domain/client/types';
import { createId } from '../../domain/ids';
import { useDialogs } from '../dialog/DialogProvider';
import { button, control, Field, heading, primaryButton } from './fields';
import { useBibleWrites } from './useBibleWrites';
import { useLanguage } from '../../i18n/LanguageContext';

export const LinksTab: React.FC = () => {
  const { t } = useLanguage();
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
      setError(t('bible.invalidLink'));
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
    else void notice({ title: t('bible.linkNotChanged'), message: t('bible.invalidLink') });
  };

  const remove = async (link: ReferenceLink) => {
    if (!(await confirm({ title: t('bible.removeLinkTitle'), message: t('bible.removeLinkMessage', { title: link.title }), confirmLabel: t('bible.remove'), danger: true }))) return;
    save((current) => current.filter((item) => item.id !== link.id), `Remove link ${link.title}`);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-3 p-4">
      <form onSubmit={add} aria-label={t('bible.addLink')} className="grid gap-2 rounded-xl border border-line-strong bg-surface-sunken p-3 @lg:grid-cols-2">
        <label><span className={heading}>{t('bible.address')}</span><input name="url" required placeholder="drive.example.com/folder" className={`${control} mt-1`} aria-invalid={!!error} /></label>
        <label><span className={heading}>{t('bible.title')}</span><input name="title" className={`${control} mt-1`} /></label>
        <label className="@lg:col-span-2"><span className={heading}>{t('bible.note')}</span><input name="note" className={`${control} mt-1`} /></label>
        {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400 @lg:col-span-2">{error}</p>}
        <div><button type="submit" className={primaryButton}><Plus className="size-3.5" /> {t('bible.addLink')}</button></div>
      </form>

      {links.length === 0 && (
        <p className="flex items-center gap-2 text-sm text-ink-muted"><Link2 className="size-4 shrink-0" /> {t('bible.linksEmptyHint')}</p>
      )}
      {links.map((link) => {
        const url = safeLinkUrl(link.url);
        return (
          <section key={link.id} aria-label={link.title} className="space-y-2 rounded-xl border border-line p-3">
            <div className="grid gap-2 @lg:grid-cols-2">
              <Field label={t('bible.title')} value={link.title} onCommit={(title) => edit(link.id, { title })} />
              <Field label={t('bible.address')} value={link.url} onCommit={(value) => editUrl(link.id, value)} />
            </div>
            <Field label={t('bible.note')} value={link.note} onCommit={(note) => edit(link.id, { note })} />
            <div className="flex flex-wrap items-center gap-2">
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer" className={button}><ExternalLink className="size-3.5" /> {t('bible.openLink')}<span className="sr-only"> {link.title}</span></a>
              ) : (
                <span className="text-xs text-rose-600 dark:text-rose-400">{t('bible.linkUnsafe')}</span>
              )}
              <button type="button" className={`${button} ml-auto`} onClick={() => void remove(link)}><Trash2 className="size-3.5" /> {t('bible.remove')}</button>
            </div>
          </section>
        );
      })}
    </div>
  );
};
