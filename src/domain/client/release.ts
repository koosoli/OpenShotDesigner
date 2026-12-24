/**
 * On-camera releases (schema v57). The app tracks who has signed what; it never
 * writes or suggests legal text. Files are asset-store references.
 */
import type { Project, ProjectRevision } from '../../types';
import type { CommandResult } from '../commands/types';
import { setProjectSectionCommand } from '../commands/projectSection';
import { upsertPersonCommand } from '../commands/people';
import { createId } from '../ids';
import type { Person } from '../people/types';
import type { OnCameraPerson, ReleaseStatus } from './types';

export const RELEASE_STATUSES: ReadonlyArray<{ id: ReleaseStatus; label: string }> = [
  { id: 'missing', label: 'Missing' },
  { id: 'requested', label: 'Requested' },
  { id: 'signed', label: 'Signed' },
  { id: 'notice', label: 'Notice at the door' },
  { id: 'not_needed', label: 'Not needed' },
];

/** Accepted release files. SVG is left out on purpose: it can carry script. */
const RELEASE_FILE_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

export const RELEASE_FILE_ACCEPT = [...Object.keys(RELEASE_FILE_TYPES), '.pdf', '.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'].join(',');

/** The type to store a picked file under, or null when it is not a PDF or image. */
export const releaseFileType = (file: { name: string; type: string }): string | null => {
  if (file.type) return file.type in RELEASE_FILE_TYPES ? file.type : null;
  const extension = file.name.split('.').pop()?.toLowerCase().replace('jpeg', 'jpg');
  return Object.keys(RELEASE_FILE_TYPES).find((type) => RELEASE_FILE_TYPES[type] === extension) ?? null;
};

export const releaseFileExtension = (mimeType: string): string => RELEASE_FILE_TYPES[mimeType] ?? 'bin';

/** Entries still waiting on a signature. */
export const isReleaseOutstanding = (entry: OnCameraPerson): boolean =>
  entry.release === 'missing' || entry.release === 'requested';

export const newOnCamera = (values: Partial<Omit<OnCameraPerson, 'id'>> = {}): OnCameraPerson => ({
  name: '',
  release: 'missing',
  ...values,
  id: createId('oncamera'),
});

export const onCameraFromPerson = (person: Person): OnCameraPerson =>
  newOnCamera({ name: person.displayName, personId: person.id });

/** A linked entry as it reads today: name, role and organisation come from the contact. */
export const resolveOnCameraEntry = (entry: OnCameraPerson, people: readonly Person[] = []): OnCameraPerson => {
  const person = entry.personId ? people.find((item) => item.id === entry.personId) : undefined;
  if (!person) return entry;
  const role = person.role ?? entry.role;
  const organisation = person.company ?? entry.organisation;
  return { ...entry, name: person.displayName, ...(role ? { role } : {}), ...(organisation ? { organisation } : {}) };
};

export const resolveOnCamera = (project: Pick<Project, 'onCamera' | 'people'>): OnCameraPerson[] =>
  (project.onCamera ?? []).map((entry) => resolveOnCameraEntry(entry, project.people));

const write = (project: Project, onCamera: OnCameraPerson[], description: string): CommandResult =>
  setProjectSectionCommand(project, { sections: { onCamera }, description });

export const addOnCameraCommand = (project: Project, input: { entry: OnCameraPerson }): CommandResult =>
  write(project, [...(project.onCamera ?? []), input.entry], 'Add on-camera entry');

export const updateOnCameraCommand = (
  project: Project,
  input: { id: string; patch: Partial<Omit<OnCameraPerson, 'id'>>; description?: string },
): CommandResult =>
  write(
    project,
    (project.onCamera ?? []).map((entry) => (entry.id === input.id ? { ...entry, ...input.patch } : entry)),
    input.description ?? 'Edit on-camera entry',
  );

/** New contact from an entry, linked to it, as one undo step. */
export const saveAsContactCommand = (project: Project, input: { id: string; personId: string }): CommandResult => {
  const entry = (project.onCamera ?? []).find((item) => item.id === input.id);
  if (!entry || !entry.name.trim()) throw new Error('saveAsContact: the entry needs a name.');
  const person: Person = {
    id: input.personId,
    displayName: entry.name.trim(),
    kind: entry.isGroup ? 'contact' : 'talent',
    ...(entry.role ? { role: entry.role } : {}),
    ...(entry.organisation ? { company: entry.organisation } : {}),
  };
  const added = upsertPersonCommand(project, { person });
  // Role and organisation now live on the contact only.
  const linked = updateOnCameraCommand(added.project, {
    id: input.id,
    patch: { personId: person.id, role: undefined, organisation: undefined },
  });
  return { project: linked.project, meta: added.meta };
};

/** Interviews linked to the entry now or in any saved revision. */
export const linkedInterviewIds = (project: Project, onCameraId: string): Set<string> =>
  new Set(
    [project, ...(project.revisions ?? []).map((revision) => revision.snapshot)]
      .flatMap((source) => source.interviews ?? [])
      .filter((interview) => interview.onCameraId === onCameraId)
      .map((interview) => interview.id),
  );

/**
 * Remove an on-camera entry (with its signed-file reference) and its interviews
 * from the project and from every saved revision, so that restoring a revision
 * does not bring the person back. One write, so one undo step.
 *
 * The description deliberately carries no name. The asset bytes are left in the
 * store: they are content-addressed (possibly shared) and undo needs them.
 */
export const eraseOnCameraCommand = (project: Project, input: { id: string }): CommandResult => {
  const interviewIds = linkedInterviewIds(project, input.id);
  const scrub = <T extends ProjectRevision['snapshot']>(source: T): T => ({
    ...source,
    ...(source.onCamera ? { onCamera: source.onCamera.filter((entry) => entry.id !== input.id) } : {}),
    ...(source.interviews
      ? { interviews: source.interviews.filter((item) => item.onCameraId !== input.id && !interviewIds.has(item.id)) }
      : {}),
  });
  const scrubbed = scrub(project);
  const result = setProjectSectionCommand(project, {
    sections: {
      ...(project.onCamera ? { onCamera: scrubbed.onCamera } : {}),
      ...(project.interviews ? { interviews: scrubbed.interviews } : {}),
    },
    description: 'Erase personal data',
  });
  return project.revisions
    ? { ...result, project: { ...result.project, revisions: project.revisions.map((revision) => ({ ...revision, snapshot: scrub(revision.snapshot) })) } }
    : result;
};
