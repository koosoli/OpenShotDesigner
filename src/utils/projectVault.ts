/**
 * The safety net beside the library: one automatic backup per project per day,
 * and a "recently deleted" bin. Both stay in this browser (IndexedDB, with a
 * localStorage fallback) and are capped.
 */
import type { Project } from '../types';
import { idbDelete, idbGet, idbGetAllKeys, idbPut, isIndexedDbAvailable, STORE_META } from '../domain/storage/idb';
import { todayIso } from '../domain/scheduling';

export const DAILY_BACKUPS_KEPT = 14;
export const TRASH_KEPT_DAYS = 30;

const BACKUP = 'daily-backup:';
const TRASH = 'trash:';
const LOCAL = 'openshotdesigner_vault_';

export interface VaultRecord { savedAt: string; project: Project }

const getRecord = async (key: string): Promise<VaultRecord | undefined> => {
  if (isIndexedDbAvailable()) return idbGet<VaultRecord>(STORE_META, key);
  const raw = localStorage.getItem(LOCAL + key);
  return raw ? (JSON.parse(raw) as VaultRecord) : undefined;
};

const putRecord = async (key: string, record: VaultRecord): Promise<void> => {
  if (isIndexedDbAvailable()) await idbPut(STORE_META, key, record);
  else localStorage.setItem(LOCAL + key, JSON.stringify(record));
};

const deleteRecord = async (key: string): Promise<void> => {
  if (isIndexedDbAvailable()) await idbDelete(STORE_META, key);
  else localStorage.removeItem(LOCAL + key);
};

const keysStartingWith = async (prefix: string): Promise<string[]> => {
  const keys = isIndexedDbAvailable()
    ? await idbGetAllKeys(STORE_META)
    : Object.keys(localStorage).filter((key) => key.startsWith(LOCAL)).map((key) => key.slice(LOCAL.length));
  return keys.filter((key) => key.startsWith(prefix)).sort();
};

const written = new Set<string>();

/**
 * Keep the project as it was the first time it was saved today. Later saves the
 * same day leave it alone, so it predates that day's edits. Never throws.
 */
export const maybeWriteDailyBackup = async (project: Project, day: string = todayIso()): Promise<void> => {
  const key = `${BACKUP}${project.id}:${day}`;
  if (written.has(key)) return;
  written.add(key);
  try {
    if (await getRecord(key)) return;
    // Named revisions are their own history; copying them daily would multiply storage.
    const { revisions: _revisions, ...snapshot } = project;
    await putRecord(key, { savedAt: new Date().toISOString(), project: snapshot });
    const all = await keysStartingWith(`${BACKUP}${project.id}:`);
    await Promise.all(all.slice(0, Math.max(0, all.length - DAILY_BACKUPS_KEPT)).map(deleteRecord));
  } catch {
    // A backup must never break the save it shadows.
    written.delete(key);
  }
};

const recordsFor = async (prefix: string): Promise<Array<VaultRecord & { key: string }>> => {
  const keys = await keysStartingWith(prefix);
  const records = await Promise.all(keys.map(async (key) => {
    const record = await getRecord(key);
    return record ? { ...record, key } : undefined;
  }));
  return records.filter((record): record is VaultRecord & { key: string } => !!record);
};

export interface DailyBackup extends VaultRecord { day: string }

/** Newest first. */
export const listDailyBackups = async (projectId: string): Promise<DailyBackup[]> =>
  (await recordsFor(`${BACKUP}${projectId}:`))
    .map(({ key, ...record }) => ({ ...record, day: key.slice(key.lastIndexOf(':') + 1) }))
    .reverse();

export const moveToTrash = (project: Project): Promise<void> =>
  putRecord(`${TRASH}${project.id}`, { savedAt: new Date().toISOString(), project }).catch(() => undefined);

export const deleteFromTrash = (projectId: string): Promise<void> => deleteRecord(`${TRASH}${projectId}`);

/** Newest first; anything older than the retention period is dropped on the way. */
export const listTrash = async (now: number = Date.now()): Promise<VaultRecord[]> => {
  const records = await recordsFor(TRASH);
  const expired = records.filter((record) => now - Date.parse(record.savedAt) > TRASH_KEPT_DAYS * 86_400_000);
  await Promise.all(expired.map((record) => deleteRecord(record.key)));
  return records
    .filter((record) => !expired.includes(record))
    .map(({ key: _key, ...record }) => record)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
};

/** Every project copy held here, so media cleanup keeps what they still use. */
export const retainedProjects = async (): Promise<Project[]> =>
  [...await recordsFor(BACKUP), ...await recordsFor(TRASH)].map((record) => record.project);
