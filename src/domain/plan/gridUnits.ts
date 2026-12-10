import type { GridSettings } from '../../types';
import { convertLength } from '../units';

export function changeGridDisplayUnit(grid: GridSettings, unit: GridSettings['unit']): Pick<GridSettings, 'unit' | 'pixelsPerUnit'> {
  return { unit, pixelsPerUnit: grid.pixelsPerUnit / convertLength(1, grid.unit, unit) };
}

export function formatPlanDistance(planDistance: number, grid: GridSettings): string {
  if (!Number.isFinite(grid.pixelsPerUnit) || grid.pixelsPerUnit <= 0 || !Number.isFinite(planDistance)) return 'Unknown';
  return `${(planDistance / grid.pixelsPerUnit).toFixed(1)} ${grid.unit}`;
}
