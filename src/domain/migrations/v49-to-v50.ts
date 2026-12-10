import type { Project } from '../../types';

/** Unconfigured export options retain their existing defaults. */
export function migrateV49ToV50(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 50 } as unknown as Project;
}
