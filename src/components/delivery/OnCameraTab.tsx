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
      await notice({ title: 'Release file', message: error instanceof Error ? error.message : 'The file could not be processed.' });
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
      title: 'Erase personal data?',
      message: [
        `This removes ${entry.name || 'this entry'} from On camera, ${interviews} linked interview${interviews === 1 ? '' : 's'} and the link to the signed release, here and in this project's saved revisions.`,
        'It does not erase everything:\n'
          + '• Undo can bring it back while this project stays open.\n'
          + '• The attached file itself stays in this device\'s storage.\n'
          + '• Files already exported, backups, synced or shared copies may still hold it.\n'
          + `• ${entry.personId ? 'Their entry in Contacts stays; delete it there. ' : ''}Their name typed elsewhere (notes, script, call sheets, interviews not linked to this entry) is not touched.`,
      ].join('\n\n'),
      confirmLabel: 'Erase',
      danger: true,
    });
    if (ok) runCommand(eraseOnCameraCommand, { id: entry.id }, { domain: 'project' });
  };

  return (
    <div className="flex flex-col gap-3">
      <section aria-label="Your release form" className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-sunken p-3">
        <div className="mr-auto min-w-0">
          <h3 className="text-xs font-semibold text-ink">Your release form</h3>
          <p className="truncate text-xs text-ink-muted">{form ? form.name : "Upload your organisation's own form (PDF or image) to keep it with the project."}</p>
        </div>
        {form && (
          <>
            <button type="button" className={buttonClass} onClick={() => void attempt(() => downloadReleaseFile(form.assetId, form.name))}>
              <Download className="size-3.5" /> Download form
            </button>
            <button type="button" className={buttonClass} aria-label="Remove release form" onClick={() => runCommand(setProjectSectionCommand, { sections: { releaseForm: undefined }, description: 'Remove release form' }, { domain: 'project' })}>
              <X className="size-3.5" /> Remove
            </button>
          </>
        )}
        <FileButton label={form ? 'Replace form' : 'Upload form'} onFile={(file) => void uploadForm(file)} />
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={primaryButtonClass} onClick={() => add(newOnCamera())}><Plus className="size-3.5" /> Add person</button>
        <button type="button" className={buttonClass} onClick={() => add(newOnCamera({ isGroup: true }))}><Users className="size-3.5" /> Add group</button>
        {available.length > 0 && (
          <select
            aria-label="Add from contacts"
            className={`${inputClass} !w-auto max-w-full`}
            value=""
            onChange={(event) => {
              const person = people.find((candidate) => candidate.id === event.target.value);
              if (person) add(onCameraFromPerson(person));
            }}
          >
            <option value="">Add from contacts…</option>
            {available.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}
          </select>
        )}
        {entries.length > 0 && (
          <span role="status" className="ml-auto text-xs text-ink-muted">
            {outstanding === 0 ? 'No releases outstanding' : `${outstanding} release${outstanding === 1 ? '' : 's'} outstanding`}
          </span>
        )}
      </div>

      {entries.length === 0 && (
        <EmptyState icon={<Users className="size-6" />} title="Who appears on camera?" offerExamples={false}>
          List people and groups, track where each release stands and attach the signed copy.
        </EmptyState>
      )}
      <ul className="flex flex-col gap-3">
        {entries.map((entry) => {
          const name = entry.name || (entry.isGroup ? 'unnamed group' : 'unnamed person');
          const fileName = `release-${entry.name || entry.id}`;
          const isContact = people.some((person) => person.id === entry.personId);
          return (
            <li key={entry.id} aria-label={name} className={`rounded-xl border bg-surface p-3 ${isReleaseOutstanding(entry) ? 'border-amber-500' : 'border-line'}`}>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <TextField label={entry.isGroup ? 'Group' : 'Name'} value={entry.name} onCommit={(value) => rename(entry, 'name', value)} />
                <TextField label="Role" value={entry.role ?? ''} onCommit={(role) => rename(entry, 'role', role)} />
                <TextField label="Organisation" value={entry.organisation ?? ''} onCommit={(organisation) => rename(entry, 'organisation', organisation)} />
                <Field label="Release">
                  <select className={inputClass} value={entry.release} onChange={(event) => update(entry.id, { release: event.target.value as ReleaseStatus })}>
                    {RELEASE_STATUSES.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}
                  </select>
                </Field>
                <Field label="Signed on">
                  <input type="date" className={inputClass} value={entry.signedOn ?? ''} onChange={(event) => update(entry.id, { signedOn: event.target.value || undefined })} />
                </Field>
                <TextField label="Note" value={entry.note ?? ''} onCommit={(note) => update(entry.id, { note })} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {entry.releaseAssetId && (
                  <>
                    <button type="button" className={buttonClass} aria-label={`View release of ${name}`} onClick={() => void attempt(() => viewReleaseFile(entry.releaseAssetId!, fileName))}>
                      <Eye className="size-3.5" /> View
                    </button>
                    <button type="button" className={buttonClass} aria-label={`Download release of ${name}`} onClick={() => void attempt(() => downloadReleaseFile(entry.releaseAssetId!, fileName))}>
                      <Download className="size-3.5" /> Download
                    </button>
                    <button type="button" className={buttonClass} aria-label={`Remove release file of ${name}`} onClick={() => update(entry.id, { releaseAssetId: undefined }, 'Remove release file')}>
                      <X className="size-3.5" /> Remove file
                    </button>
                  </>
                )}
                <FileButton label={entry.releaseAssetId ? 'Replace file' : 'Attach signed release'} ariaLabel={`Attach signed release for ${name}`} onFile={(file) => void attach(entry, file)} />
                <span className="ml-auto flex flex-wrap gap-2">
                  {isContact ? (
                    <span className="self-center text-xs text-ink-muted">In contacts</span>
                  ) : (
                    <button type="button" className={buttonClass} disabled={!entry.name.trim()} onClick={() => runCommand(saveAsContactCommand, { id: entry.id, personId: createId('person') }, { domain: 'project' })}>
                      <UserPlus className="size-3.5" /> Save as contact
                    </button>
                  )}
                  <button type="button" className={`${buttonClass} !text-rose-600`} aria-label={`Erase personal data of ${name}`} onClick={() => void erase(entry)}>
                    <ShieldX className="size-3.5" /> Erase personal data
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
