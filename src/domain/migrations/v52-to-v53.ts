import type { Project } from '../../types';

/** Covers without a custom frame use the original photo layout. */
export function migrateV52ToV53(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 53 } as unknown as Project;
}
