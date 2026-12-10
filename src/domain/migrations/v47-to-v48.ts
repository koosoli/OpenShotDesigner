import type { Project } from '../../types';

/** Existing folder layouts keep their section defaults until a page is customized. */
export function migrateV47ToV48(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 48 } as unknown as Project;
}
