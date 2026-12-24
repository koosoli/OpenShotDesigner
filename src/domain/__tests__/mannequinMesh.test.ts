import { describe, expect, it } from 'vitest';
import type { ActorElement, GridSettings } from '../../types';
import { buildAssetPreview } from '../plan/assetPreview';
import { buildMannequin, personDetailFor, type PersonDetail } from '../plan/mannequinMesh';

const build = (seated: boolean, detail: PersonDetail = 'medium', heightMm = 1750) =>
  buildMannequin({ heightMm, seated, color: '#38bdf8', detail });

describe('mannequin mesh', () => {
  it.each([[false, 1750, 1750], [false, 1200, 1200], [true, 1750, 1750 * .78], [true, 1900, 1900 * .78]])(
    'stands on the floor and matches the height (seated %s, %i mm)', (seated, heightMm, top) => {
      const z = build(seated, 'medium', heightMm).flatMap(part => part.positions.map(p => p[2]));
      expect(Math.min(...z)).toBeCloseTo(0, 0);
      expect(Math.abs(Math.max(...z) - top)).toBeLessThan(heightMm * .004);
    });

  it.each(['low', 'medium', 'high'] as const)('has finite unit normals and valid triangles at %s detail', (detail) => {
    for (const seated of [false, true]) for (const part of build(seated, detail)) {
      expect(part.normals).toHaveLength(part.positions.length);
      expect(part.triangles.length % 3).toBe(0);
      expect(part.positions.flat().every(Number.isFinite)).toBe(true);
      expect(part.triangles.every(i => i >= 0 && i < part.positions.length)).toBe(true);
      expect(part.normals.every(n => Math.abs(Math.hypot(...n) - 1) < 1e-6)).toBe(true);
    }
  });

  it('points normals outwards and puts the nose on the facing side', () => {
    const parts = build(false, 'high');
    const hair = parts.find(part => part.color === '#3b2a21')!;
    const crown = hair.positions.reduce((best, p, i) => p[2] > hair.positions[best][2] ? i : best, 0);
    expect(hair.normals[crown][2]).toBeGreaterThan(.9);
    const head = parts.find(part => part.color === '#d9a583')!.positions.filter(p => p[2] > 1750 * .87);
    expect(Math.max(...head.map(p => p[0]))).toBeGreaterThan(-Math.min(...head.map(p => p[0])));
  });

  it('is cached, lighter for crowds, and turns with the actor', () => {
    expect(build(false)).toBe(build(false));
    const count = (detail: PersonDetail) => build(false, detail).reduce((sum, part) => sum + part.triangles.length, 0);
    expect(count('low')).toBeLessThan(count('medium'));
    expect(count('medium')).toBeLessThan(count('high'));
    expect([personDetailFor(2), personDetailFor(8), personDetailFor(30)]).toEqual(['high', 'medium', 'low']);

    const grid: GridSettings = { unit: 'm', pixelsPerUnit: 100, size: 20, snap: true, showGrid: true };
    const actor: ActorElement = { id: 'a', type: 'actor', name: 'A', characterLetter: 'A', color: '#38bdf8', heightCm: 175,
      x: 0, y: 0, rotation: 90, isStanding: true, path: [] };
    const solids = buildAssetPreview([actor], undefined, grid);
    const points = solids.flatMap(solid => solid.corners);
    // Facing +y, the shoulders span x.
    const span = (values: number[]) => Math.max(...values) - Math.min(...values);
    expect(span(points.map(p => p.x))).toBeGreaterThan(span(points.map(p => p.y)));
    expect(solids.every(solid => solid.smooth!.normals.every(n => Math.abs(Math.hypot(n.x, n.y, n.z) - 1) < 1e-6))).toBe(true);
  });
});
