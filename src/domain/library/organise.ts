/**
 * How the project library is organised: workspaces (a company, client or
 * folder) and archiving. This is this browser's filing, not project data.
 */
import type { ProjectSummary } from '../storage/types';

export interface LibraryEntryMeta {
  /** Chosen workspace; an empty string means "none", overriding the company. */
  workspace?: string;
  archived?: boolean;
}

export type LibraryMeta = Record<string, LibraryEntryMeta>;

export const workspaceOf = (entry: ProjectSummary, meta: LibraryMeta): string =>
  (meta[entry.id]?.workspace ?? entry.company ?? '').trim();

export interface LibraryGroup { workspace: string; projects: ProjectSummary[] }

/** Matching projects by workspace, A–Z with unfiled last; order within a group is kept. */
export const groupLibrary = (
  entries: readonly ProjectSummary[],
  meta: LibraryMeta,
  { query = '', archived = false }: { query?: string; archived?: boolean } = {},
): LibraryGroup[] => {
  const needle = query.trim().toLocaleLowerCase();
  const groups = new Map<string, ProjectSummary[]>();
  for (const entry of entries) {
    if (!!meta[entry.id]?.archived !== archived) continue;
    const workspace = workspaceOf(entry, meta);
    if (needle && !`${entry.title} ${entry.director ?? ''} ${workspace}`.toLocaleLowerCase().includes(needle)) continue;
    groups.set(workspace, [...(groups.get(workspace) ?? []), entry]);
  }
  return [...groups]
    .sort(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b)))
    .map(([workspace, projects]) => ({ workspace, projects }));
};
