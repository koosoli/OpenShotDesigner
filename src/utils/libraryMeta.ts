import type { LibraryEntryMeta, LibraryMeta } from '../domain/library/organise';

const KEY = 'openshotdesigner_library_meta_v1';

export const readLibraryMeta = (): LibraryMeta => {
  try {
    return (JSON.parse(localStorage.getItem(KEY) || '{}') as LibraryMeta) ?? {};
  } catch {
    return {};
  }
};

export const patchLibraryMeta = (projectId: string, patch: LibraryEntryMeta): LibraryMeta => {
  const all = readLibraryMeta();
  const next = { ...all, [projectId]: { ...all[projectId], ...patch } };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Filing preferences only; losing them never loses a project.
  }
  return next;
};
