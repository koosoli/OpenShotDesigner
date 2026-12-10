import type { OrbitView } from '../plan/scenePreviewMesh';

export interface SceneLightingSettings {
  lighting: boolean;
  bounce: boolean;
  ambient: number;
  lightTilt: number;
}

export interface SceneRenderView extends OrbitView, SceneLightingSettings {}

const inRange = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && value >= min && value <= max;

export function isSceneRenderView(input: unknown): input is SceneRenderView {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  const { angle, tilt, zoom, panX, panY, lighting, bounce, ambient, lightTilt } = input as Record<string, unknown>;
  return inRange(angle, 0, 360) && inRange(tilt, 5, 89) && inRange(zoom, .25, 12) &&
    Number.isFinite(panX) && Number.isFinite(panY) && typeof lighting === 'boolean' &&
    typeof bounce === 'boolean' && inRange(ambient, 0, 1) && inRange(lightTilt, -60, 80);
}
