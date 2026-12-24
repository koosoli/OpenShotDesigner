/**
 * Production-wide defaults for new shots: how they are numbered and what camera
 * settings they start with. All optional; an unset field keeps the app's
 * built-in behaviour.
 */
import type { AspectRatio, SensorFormat } from '../../types';

export type ShotNumberStyle = 'scene_slash_number' | 'scene_alphabetic' | 'numeric' | 'alphabetic';

export interface ShotDefaults {
  numberStyle?: ShotNumberStyle;
  aspectRatio?: AspectRatio;
  frameRate?: number;
  lensMm?: number;
  sensorFormat?: SensorFormat;
}

export const SHOT_NUMBER_STYLES: ReadonlyArray<{ id: ShotNumberStyle; label: string; sample: string }> = [
  { id: 'scene_slash_number', label: 'Scene / shot', sample: '1/1, 1/2' },
  { id: 'scene_alphabetic', label: 'Scene + letters', sample: '1A, 1B' },
  { id: 'numeric', label: 'Numbers', sample: '1, 2' },
  { id: 'alphabetic', label: 'Letters', sample: 'A, B' },
];

export const CAMERA_PRESETS: ReadonlyArray<{ id: string; label: string; values: Omit<ShotDefaults, 'numberStyle'> }> = [
  { id: 'cinema', label: 'Cinema · 2.39:1 · 24 fps', values: { aspectRatio: '2.39:1', frameRate: 24, lensMm: 35, sensorFormat: 'Super35' } },
  { id: 'broadcast', label: 'Broadcast · 16:9 · 25 fps', values: { aspectRatio: '16:9', frameRate: 25, lensMm: 35, sensorFormat: 'Super35' } },
  { id: 'vertical', label: 'Vertical social · 9:16 · 30 fps', values: { aspectRatio: '9:16', frameRate: 30, lensMm: 28, sensorFormat: 'FullFrame' } },
];

/** A, B … Z, A1, B1 … — the lettering the Renumber action uses. */
const letters = (index: number): string =>
  String.fromCharCode(65 + (index % 26)) + (index >= 26 ? `${Math.floor(index / 26)}` : '');

/** The number of the shot at `index` (0-based) within its scene. */
export const formatShotNumber = (style: ShotNumberStyle, scene: string, index: number): string => {
  if (style === 'numeric') return `${index + 1}`;
  if (style === 'alphabetic') return letters(index);
  if (style === 'scene_alphabetic') return `${scene}${letters(index)}`;
  return `${scene}/${index + 1}`;
};

/** The first free number at or after the position a new shot would take. */
export const freeShotNumber = (
  style: ShotNumberStyle,
  scene: string,
  existing: ReadonlyArray<{ shotNumber?: string }>,
): string => {
  const taken = new Set(existing.map((shot) => shot.shotNumber?.trim().toUpperCase()));
  let index = existing.length;
  while (taken.has(formatShotNumber(style, scene, index).toUpperCase())) index += 1;
  return formatShotNumber(style, scene, index);
};
