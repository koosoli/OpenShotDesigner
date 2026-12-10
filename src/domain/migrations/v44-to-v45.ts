import type { Project } from '../../types';

/** Image and table blocks are additive. Existing writing blocks keep their formats. */
export function migrateV44ToV45(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 45 } as unknown as Project;
}
