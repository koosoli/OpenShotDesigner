import type { Project } from '../../types';

/** Existing covers keep their document content and acquire a layout when one is applied. */
export function migrateV50ToV51(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 51 } as unknown as Project;
}
