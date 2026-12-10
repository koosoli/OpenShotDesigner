import type { Project } from '../../types';

/** Page arrangement and per-prop label visibility are optional overrides. */
export function migrateV48ToV49(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 49 } as unknown as Project;
}
