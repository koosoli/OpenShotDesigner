import type { SceneSetup } from '../../types';

/** Restore optional camera backlinks after a shot is removed. */
export function repairCameraShotLinks(setup: Pick<SceneSetup, 'elements' | 'shots'>): SceneSetup['elements'] {
  const shotIds = new Set(setup.shots.map(({ id }) => id));
  return setup.elements.map((element) => {
    if (element.type !== 'camera' || !element.associatedShotId || shotIds.has(element.associatedShotId)) return element;
    return { ...element, associatedShotId: setup.shots.find((shot) => shot.cameraId === element.id)?.id };
  });
}
