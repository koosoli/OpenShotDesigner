import { describe, expect, it } from 'vitest';
import { groupLibrary } from '../library/organise';
import type { ProjectSummary } from '../storage/types';

const entry = (id: string, company?: string): ProjectSummary =>
  ({ id, title: id, updatedAt: '', setupCount: 1, shotCount: 0, hasScript: false, company });

describe('project library filing', () => {
  const entries = [entry('loose'), entry('ad', 'Acme'), entry('old', 'Acme')];

  it('groups by workspace with unfiled last, hiding archived', () => {
    const groups = groupLibrary(entries, { old: { archived: true } });
    expect(groups.map((group) => [group.workspace, group.projects.map((item) => item.id)])).toEqual([['Acme', ['ad']], ['', ['loose']]]);
    expect(groupLibrary(entries, { old: { archived: true } }, { archived: true })[0].projects[0].id).toBe('old');
  });

  it('lets a chosen workspace override the company and searches it', () => {
    expect(groupLibrary(entries, { loose: { workspace: 'Zeta' } }, { query: 'zet' })).toHaveLength(1);
    expect(groupLibrary(entries, { ad: { workspace: '' } }).find((group) => !group.workspace)?.projects).toHaveLength(2);
  });
});
