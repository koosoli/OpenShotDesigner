import type { Project } from '../../types';

/** Folder assembly and the additional writing templates are optional. */
export function migrateV45ToV46(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 46 } as unknown as Project;
}
