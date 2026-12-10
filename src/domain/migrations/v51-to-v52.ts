import type { Project } from '../../types';

/** Existing covers keep their chosen layouts; the photo frame is optional. */
export function migrateV51ToV52(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 52 } as unknown as Project;
}
