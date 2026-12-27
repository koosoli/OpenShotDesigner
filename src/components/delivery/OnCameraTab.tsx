import React, { useRef } from 'react';
import { Download, Eye, Paperclip, Plus, ShieldX, UserPlus, Users, X } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { setProjectSectionCommand } from '../../domain/commands/projectSection';
import {
  addOnCameraCommand, eraseOnCameraCommand, isReleaseOutstanding, linkedInterviewIds, newOnCamera, onCameraFromPerson,
  RELEASE_FILE_ACCEPT, RELEASE_STATUSES, resolveOnCamera, saveAsContactCommand, updateOnCameraCommand,
} from '../../domain/client/release';
import type { OnCameraPerson, ReleaseStatus } from '../../domain/client/types';
import { patchPersonCommand } from '../../domain/commands/collections';
import { createId } from '../../domain/ids';
import type { Person } from '../../domain/people/types';
import { useDialogs } from '../dialog/DialogProvider';
import { EmptyState } from '../common/EmptyState';
import { downloadReleaseFile, storeReleaseFile, viewReleaseFile } from './releaseFiles';
import { buttonClass, Field, inputClass, primaryButtonClass, TextField } from './shared';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

/** Display labels for domain release statuses; stored values stay untouched. */
const RELEASE_STATUS_LABEL_KEYS: Record<ReleaseStatus, I18nKey> = {
  missing: 'delivery.releaseStatus.missing',
  requested: 'delivery.releaseStatus.requested',
  signed: 'delivery.releaseStatus.signed',
  notice: 'delivery.releaseStatus.notice',
  not_needed: 'delivery.releaseStatus.not_needed',
};

/** A button that opens a file picker; keyboard reachable, unlike a styled label. */
const FileButton: React.FC<{ label: string; ariaLabel?: string; onFile: (file: File) => void }> = ({ label, ariaLabel, onFile }) => {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={buttonClass} aria-label={ariaLabel} onClick={() => ref.current?.click()}>
        <Paperclip className="size-3.5" /> {label}
      </button>
      <input
        ref={ref}
        type="file"
        accept={RELEASE_FILE_ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
    </>
  );
};

export const OnCameraTab: React.FC = () => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { confirm, notice } = useDialogs();
  const entries = resolveOnCamera(project);
  const people = project.people ?? [];
  const form = project.releaseForm;
  const outstanding = entries.filter(isReleaseOutstanding).length;
  const linked = new Set(entries.map((entry) => entry.personId));
  const available = people.filter((person) => !linked.has(person.id));
  // A file is stored asynchronously; never write it into a project opened meanwhile.
  const projectId = useRef(project.id);
  projectId.current = project.id;

  const update = (id: string, patch: Partial<OnCameraPerson>, description?: string) =>
    runCommand(updateOnCameraCommand, { id, patch, description }, { domain: 'project' });
  const add = (entry: OnCameraPerson) => runCommand(addOnCameraCommand, { entry }, { domain: 'project' });

  // A linked entry's name, role and organisation are the contact's: edit them there.
  const rename = (entry: OnCameraPerson, key: 'name' | 'role' | 'organisation', value: string) => {
    if (!people.some((person) => person.id === entry.personId)) {
      update(entry.id, { [key]: value });
      return;
    }
    const updates: Partial<Person> = key === 'name' ? { displayName: value.trim() }
      : key === 'role' ? { role: value || undefined } : { company: value || undefined };
    if (key === 'name' && !value.trim()) return;
    runCommand(patchPersonCommand, { personId: entry.personId!, updates }, { domain: 'people' });
    // Drop the entry's own leftover so a cleared contact field stays cleared.
    if (key !== 'name' && project.onCamera?.find((item) => item.id === entry.id)?.[key]) update(entry.id, { [key]: undefined });
  };

  const attempt = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      await notice({ title: t('delivery.releaseFileTitle'), message: error instanceof Error ? error.message : t('delivery.fileProcessFailed') });
    }
  };

  const attach = (entry: OnCameraPerson, file: File) => attempt(async () => {
    const started = project.id;
    const releaseAssetId = await storeReleaseFile(file);
    if (projectId.current === started) update(entry.id, { releaseAssetId, release: 'signed' }, 'Attach signed release');
  });

  const uploadForm = (file: File) => attempt(async () => {
    const started = project.id;
    const assetId = await storeReleaseFile(file);
    if (projectId.current !== started) return;
    runCommand(setProjectSectionCommand, { sections: { releaseForm: { name: file.name, assetId } }, description: 'Upload release form' }, { domain: 'project' });
  });

  const erase = async (entry: OnCameraPerson) => {
    const interviews = linkedInterviewIds(project, entry.id).size;
    const ok = await confirm({
      title: t('delivery.eraseTitle'),
      message: [
        t(interviews === 1 ? 'delivery.eraseIntroOne' : 'delivery.eraseIntroMany', { name: entry.name || t('delivery.eraseThisEntry'), count: interviews }),
        t('delivery.eraseLimitsIntro') + '\n'
          + t('delivery.eraseLimitUndo') + '\n'
          + t('delivery.eraseLimitFile') + '\n'
          + t('delivery.eraseLimitCopies') + '\n'
          + (entry.personId ? t('delivery.eraseLimitContacts') : '• ') + t('delivery.eraseLimitElsewhere'),
      ].join('\n\n'),
      confirmLabel: t('delivery.erase'),
      danger: true,
    });
    if (ok) runCommand(eraseOnCameraCommand, { id: entry.id }, { domain: 'project' });
  };

  return (
    <div className="flex flex-col gap-3">
      <section aria-label={t('delivery.yourReleaseForm')} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-sunken p-3">
        <div className="mr-auto min-w-0">
          <h3 className="text-xs font-semibold text-ink">{t('delivery.yourReleaseForm')}</h3>
          <p className="truncate text-xs text-ink-muted">{form ? form.name : t('delivery.releaseFormHint')}</p>
        </div>
        {form && (
          <>
            <button type="button" className={buttonClass} onClick={() => void attempt(() => downloadReleaseFile(form.assetId, form.name))}>
              <Download className="size-3.5" /> {t('delivery.downloadForm')}
            </button>
            <button type="button" className={buttonClass} aria-label={t('delivery.removeReleaseForm')} onClick={() => runCommand(setProjectSectionCommand, { sections: { releaseForm: undefined }, description: 'Remove release form' }, { domain: 'project' })}>
              <X className="size-3.5" /> {t('delivery.remove')}
            </button>
          </>
        )}
        <FileButton label={form ? t('delivery.replaceForm') : t('delivery.uploadForm')} onFile={(file) => void uploadForm(file)} />
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={primaryButtonClass} onClick={() => add(newOnCamera())}><Plus className="size-3.5" /> {t('delivery.addPerson')}</button>
        <button type="button" className={buttonClass} onClick={() => add(newOnCamera({ isGroup: true }))}><Users className="size-3.5" /> {t('delivery.addGroup')}</button>
        {available.length > 0 && (
          <select
            aria-label={t('delivery.addFromContacts')}
            className={`${inputClass} !w-auto max-w-full`}
            value=""
            onChange={(event) => {
              const person = people.find((candidate) => candidate.id === event.target.value);
              if (person) add(onCameraFromPerson(person));
            }}
          >
            <option value="">{t('delivery.addFromContactsEllipsis')}</option>
            {available.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}
          </select>
        )}
        {entries.length > 0 && (
          <span role="status" className="ml-auto text-xs text-ink-muted">
            {outstanding === 0 ? t('delivery.noReleasesOutstanding') : t(outstanding === 1 ? 'delivery.releasesOutstandingOne' : 'delivery.releasesOutstandingMany', { count: outstanding })}
          </span>
        )}
      </div>

      {entries.length === 0 && (
        <EmptyState icon={<Users className="size-6" />} title={t('delivery.emptyOnCameraTitle')} offerExamples={false}>
          {t('delivery.emptyOnCameraHint')}
        </EmptyState>
      )}
      <ul className="flex flex-col gap-3">
        {entries.map((entry) => {
          const name = entry.name || (entry.isGroup ? t('delivery.unnamedGroup') : t('delivery.unnamedPerson'));
          const fileName = `release-${entry.name || entry.id}`;
          const isContact = people.some((person) => person.id === entry.personId);
          return (
            <li key={entry.id} aria-label={name} className={`rounded-xl border bg-surface p-3 ${isReleaseOutstanding(entry) ? 'border-amber-500' : 'border-line'}`}>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <TextField label={entry.isGroup ? t('delivery.group') : t('delivery.name')} value={entry.name} onCommit={(value) => rename(entry, 'name', value)} />
                <TextField label={t('delivery.role')} value={entry.role ?? ''} onCommit={(role) => rename(entry, 'role', role)} />
                <TextField label={t('delivery.organisation')} value={entry.organisation ?? ''} onCommit={(organisation) => rename(entry, 'organisation', organisation)} />
                <Field label={t('delivery.release')}>
                  <select className={inputClass} value={entry.release} onChange={(event) => update(entry.id, { release: event.target.value as ReleaseStatus })}>
                    {RELEASE_STATUSES.map((status) => <option key={status.id} value={status.id}>{t(RELEASE_STATUS_LABEL_KEYS[status.id])}</option>)}
                  </select>
                </Field>
                <Field label={t('delivery.signedOn')}>
                  <input type="date" className={inputClass} value={entry.signedOn ?? ''} onChange={(event) => update(entry.id, { signedOn: event.target.value || undefined })} />
                </Field>
                <TextField label={t('delivery.note')} value={entry.note ?? ''} onCommit={(note) => update(entry.id, { note })} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {entry.releaseAssetId && (
                  <>
                    <button type="button" className={buttonClass} aria-label={t('delivery.viewReleaseOf', { name })} onClick={() => void attempt(() => viewReleaseFile(entry.releaseAssetId!, fileName))}>
                      <Eye className="size-3.5" /> {t('delivery.view')}
                    </button>
                    <button type="button" className={buttonClass} aria-label={t('delivery.downloadReleaseOf', { name })} onClick={() => void attempt(() => downloadReleaseFile(entry.releaseAssetId!, fileName))}>
                      <Download className="size-3.5" /> {t('delivery.download')}
                    </button>
                    <button type="button" className={buttonClass} aria-label={t('delivery.removeReleaseFileOf', { name })} onClick={() => update(entry.id, { releaseAssetId: undefined }, 'Remove release file')}>
                      <X className="size-3.5" /> {t('delivery.removeFile')}
                    </button>
                  </>
                )}
                <FileButton label={entry.releaseAssetId ? t('delivery.replaceFile') : t('delivery.attachSignedRelease')} ariaLabel={t('delivery.attachSignedReleaseFor', { name })} onFile={(file) => void attach(entry, file)} />
                <span className="ml-auto flex flex-wrap gap-2">
                  {isContact ? (
                    <span className="self-center text-xs text-ink-muted">{t('delivery.inContacts')}</span>
                  ) : (
                    <button type="button" className={buttonClass} disabled={!entry.name.trim()} onClick={() => runCommand(saveAsContactCommand, { id: entry.id, personId: createId('person') }, { domain: 'project' })}>
                      <UserPlus className="size-3.5" /> {t('delivery.saveAsContact')}
                    </button>
                  )}
                  <button type="button" className={`${buttonClass} !text-rose-600`} aria-label={t('delivery.erasePersonalDataOf', { name })} onClick={() => void erase(entry)}>
                    <ShieldX className="size-3.5" /> {t('delivery.erasePersonalData')}
                  </button>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
