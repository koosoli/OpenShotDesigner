import type { Project } from '../../types';

/**
 * v56 -> v57: optional project type, cover image, brief, bible notes, links,
 * interviews, on-camera releases and deliverables. All absent until used.
 */
export function migrateV56ToV57(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 57 } as unknown as Project;
}
