import type { BackgroundImage, CameraElement, FloorPlanElement, Shot } from '../../types';
import { slotsOf } from '../../utils/storyboardFrames';
import { elementsBounds, padBounds, type PlanBounds } from '../plan/elementBounds';

const EMPTY_PLAN: PlanBounds = { minX: 100, minY: 100, maxX: 900, maxY: 600 };

export function blueprintViewport(input: {
  elements: readonly FloorPlanElement[];
  images: readonly BackgroundImage[];
  storyboards?: { shots: readonly Shot[]; cameras: readonly CameraElement[] };
  zoom: { z: number; panX: number; panY: number };
  fillPage: boolean;
}) {
  const { elements, images, storyboards, fillPage, zoom } = input;
  const elementBox = elementsBounds(elements, { includePath: true, markerHalfExtent: 40 });
  let bounds = elementBox ? padBounds(elementBox, fillPage ? 20 : 60) : undefined;
  const include = (other: PlanBounds) => {
    bounds = bounds ? {
      minX: Math.min(bounds.minX, other.minX), minY: Math.min(bounds.minY, other.minY),
      maxX: Math.max(bounds.maxX, other.maxX), maxY: Math.max(bounds.maxY, other.maxY),
    } : other;
  };
  for (const { x, y, width, height } of images) {
    include(padBounds({ minX: x, minY: y, maxX: x + width, maxY: y + height }, 20));
  }
  if (storyboards) {
    for (const shot of storyboards.shots) {
      const camera = storyboards.cameras.find(({ id }) => id === shot.cameraId);
      if (!camera) continue;
      slotsOf(shot, camera).forEach((slot, index) => {
        if (!slot.frame?.image) return;
        const { x, y } = slot.frame.canvasPosition ?? { x: slot.anchor.x + 110, y: slot.anchor.y - 60 + index * 20 };
        include(padBounds({ minX: x, minY: y, maxX: x, maxY: y }, 60));
      });
    }
  }
  const { minX, minY, maxX, maxY } = bounds ?? EMPTY_PLAN;
  const fullWidth = Math.max(fillPage ? 1 : 800, maxX - minX);
  const fullHeight = Math.max(fillPage ? 1 : 500, maxY - minY);
  const fullMinX = (minX + maxX - fullWidth) / 2;
  const fullMinY = (minY + maxY - fullHeight) / 2;
  const viewportWidth = fullWidth / zoom.z;
  const viewportHeight = fullHeight / zoom.z;
  const slackX = (fullWidth - viewportWidth) / 2;
  const slackY = (fullHeight - viewportHeight) / 2;
  return {
    fullMinX, fullMinY, fullWidth, fullHeight, viewportWidth, viewportHeight,
    viewBoxMinX: fullMinX + slackX + Math.min(slackX, Math.max(-slackX, zoom.panX)),
    viewBoxMinY: fullMinY + slackY + Math.min(slackY, Math.max(-slackY, zoom.panY)),
  };
}
