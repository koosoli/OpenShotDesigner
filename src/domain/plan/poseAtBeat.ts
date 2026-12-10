import type { FloorPlanElement, PlanGroup } from '../../types';
import { getInterpolatedPositionAndRotation } from '../../utils/geometry';
import { computeGroupPoseOverrides, type ElementPose } from './groupAnimation';

/** Apply the group's rigid transform before evaluating any member's own path. */
export function posePlanGroups(
  elements: FloorPlanElement[], groups: PlanGroup[] | undefined, beat: number,
): FloorPlanElement[] {
  const poses = new Map<string, ElementPose>();
  for (const group of groups ?? []) {
    if (!group.path?.length) continue;
    computeGroupPoseOverrides(elements, group, beat).forEach((pose, id) => poses.set(id, pose));
  }
  if (poses.size === 0) return elements;
  return elements.map((element) => {
    const pose = poses.get(element.id);
    if (!pose) return element;
    const base = { x: pose.x, y: pose.y, rotation: pose.rotation };
    if (element.type === 'cable') {
      return { ...element, ...base, x2: pose.x2 ?? element.x2, y2: pose.y2 ?? element.y2,
        path: pose.pathPoints?.filter((point) => !('beat' in point)) ?? element.path };
    }
    if ('x2' in element && pose.x2 !== undefined && pose.y2 !== undefined) {
      return { ...element, ...base, x2: pose.x2, y2: pose.y2 };
    }
    if (element.type === 'stroke' && pose.strokePoints) {
      return { ...element, ...base, points: pose.strokePoints };
    }
    if (pose.pathPoints && (element.type === 'camera' || element.type === 'actor' || element.type === 'light' || element.type === 'prop')) {
      return { ...element, ...base, path: pose.pathPoints.filter((point) => 'beat' in point) };
    }
    return { ...element, ...base };
  });
}

export function posePlanElements(
  elements: FloorPlanElement[], groups: PlanGroup[] | undefined, beat: number,
): FloorPlanElement[] {
  const posed = posePlanGroups(elements, groups, beat);
  if (!posed.some((element) => element.type !== 'cable' && 'path' in element && element.path?.length)) return posed;
  return posed.map((element) => {
    if (element.type === 'cable' || !('path' in element) || !element.path?.length) return element;
    const { position, rotation } = getInterpolatedPositionAndRotation(element, element.rotation, element.path, beat);
    return { ...element, ...position, rotation };
  });
}
