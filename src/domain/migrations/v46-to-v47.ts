import type { Project } from '../../types';

/** New print formatting and document fonts are optional and resolve to display defaults. */
export function migrateV46ToV47(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 47 } as unknown as Project;
}
