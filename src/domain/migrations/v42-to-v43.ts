import type { Project } from '../../types';
import { repairCameraShotLinks } from '../shots/repairCameraShotLinks';

/** Preserve placements when legacy camera backlinks point to already-removed shots. */
export function migrateV42ToV43(raw: Record<string, unknown>): Project {
  const project = raw as unknown as Project;
  const repairSetups = (setups: Project['setups']) => setups.map((setup) =>
    Array.isArray(setup?.elements) && Array.isArray(setup.shots)
      ? { ...setup, elements: repairCameraShotLinks(setup) }
      : setup,
  );
  return {
    ...project,
    schemaVersion: 43,
    setups: repairSetups(project.setups),
    ...(project.revisions ? {
      revisions: project.revisions.map((revision) => ({
        ...revision,
        snapshot: {
          ...revision.snapshot,
          setups: repairSetups(revision.snapshot.setups),
        },
      })),
    } : {}),
  };
}
