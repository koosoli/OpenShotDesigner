import type { FloorPlanElement, GridSettings, PlanLayer } from '../../types';
import { buildPlanArchitecture, openingVerticalSpanMm } from './planArchitecture';
import { previewOpening } from './openingPreview';
import type { PreviewSolid } from './assetPreview';
import { resolveStraightWallJoins, wallSpanCorners } from './straightWallJoins';
import { solidWallSpans } from './wallOpenings';
import { elementElevationMm } from './elevation';
import { smoothShade } from './mannequinMesh';
import { previewRgb } from './sceneLighting';

export function buildWallPreview(
  elements: readonly FloorPlanElement[],
  layers: readonly PlanLayer[] | undefined,
  grid: GridSettings,
  includeOpeningPanels = false,
): PreviewSolid[] {
  const architecture = buildPlanArchitecture(elements, layers, grid);

  const walls = architecture?.walls ?? [];
  const elevations = new Map(elements.map((element) => [element.id, elementElevationMm(element)]));
  const lines = walls.map(({ id, start, end, lengthMm, thicknessMm }) => ({
    id, start, end, length: lengthMm, half: thicknessMm / 2,
    dir: { x: (end.x - start.x) / lengthMm, y: (end.y - start.y) / lengthMm },
  }));
  const joins = resolveStraightWallJoins(lines);
  return walls.flatMap((wall, wallIndex) => {
    const cuts = wall.openings.flatMap((opening) => {
      const span = openingVerticalSpanMm(opening.kind, wall.heightMm, elevations.get(opening.elementId));
      return span ? [{ ...opening, ...span }] : [];
    });
    const stops = [...new Set([0, 1, ...cuts.flatMap(({ start, end }) => [start, end])])].sort((a, b) => a - b);

    const solids = stops.slice(1).flatMap((end, index) => {
      const start = stops[index];
      const verticalCuts = cuts.filter((cut) => cut.start < end && cut.end > start).map((cut) => ({
        start: cut.bottom / wall.heightMm,
        end: cut.top / wall.heightMm,
      }));
      const corners = wallSpanCorners(lines[wallIndex], start, end, joins.get(wall.id));
      return solidWallSpans(verticalCuts).map(({ start: bottom, end: top }) => ({
        wallId: wall.id,
        color: wall.color,
        reflectingWall: true,
        corners: [bottom, top].flatMap((height) => corners.map(({ x, y }) => ({ x, y, z: height * wall.heightMm }))),
      }));
    });
    const result = includeOpeningPanels
      ? [...solids, ...cuts.flatMap((opening) => previewOpening(wall, opening, architecture?.doorsById.get(opening.elementId)))]
      : solids;
    return result.map((solid) => ({ ...solid, corners: solid.corners.map((point) => ({ ...point, z: point.z + wall.elevationMm })) }));
  });
}

export function prismFaces(sides: number): number[][] {
  const top = Array.from({ length: sides }, (_, index) => sides + index);
  const walls = top.map((_, index) => {
    const next = (index + 1) % sides;
    return [index, next, sides + next, sides + index];
  });
  // Equipment prisms can face sideways or slope, exposing either cap.
  return [top, ...walls, top.map((index) => index - sides).reverse()];
}

function shadedHex(color: string, shade: number): string {
  return `#${previewRgb(color).map((channel) => Math.round(Math.min(1, channel * shade) * 255).toString(16).padStart(2, '0')).join('')}`;
}

export function projectWallPreview(solids: readonly PreviewSolid[], angleDegrees: number, tiltDegrees = 36) {
  if (solids.length === 0) return null;
  const angle = angleDegrees * Math.PI / 180;
  const tilt = tiltDegrees * Math.PI / 180;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const faces = solids.flatMap(({ wallId, corners, color, smooth }, solidIndex) => {
    const projected = corners.map(({ x, y, z }) => {
      const along = x * Math.sin(angle) + y * Math.cos(angle);
      const px = x * Math.cos(angle) - y * Math.sin(angle);
      const py = along * Math.sin(tilt) - z * Math.cos(tilt);
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
      return { x: px, y: py, depth: along * Math.cos(tilt) + z * Math.sin(tilt) };
    });
    if (smooth) {
      return Array.from({ length: smooth.triangles.length / 3 }, (_, faceIndex) => faceIndex).flatMap((faceIndex) => {
        const indices = smooth.triangles.slice(faceIndex * 3, faceIndex * 3 + 3);
        const [a, b, c] = indices.map((index) => projected[index]);
        if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) <= 0) return [];
        const [x, y, z] = (['x', 'y', 'z'] as const).map((axis) => indices.reduce((sum, i) => sum + smooth.normals[i][axis], 0) / 3);
        return [{
          key: `${wallId}-${solidIndex}-${faceIndex}`,
          points: `${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y}`,
          depth: (a.depth + b.depth + c.depth) / 3,
          // One opaque colour from the vertex normals: flat SVG has no interpolation.
          color: shadedHex(color, smoothShade(x, y, z)),
          shade: 0,
          seam: true,
        }];
      });
    }
    return prismFaces(corners.length / 2).flatMap((indices, faceIndex) => {
      const points = indices.map((index) => projected[index]);
      const area = points.reduce((sum, point, index) => {
        const next = points[(index + 1) % points.length];
        return sum + point.x * next.y - point.y * next.x;
      }, 0);
      if (area <= 0) return [];
      return [{
        key: `${wallId}-${solidIndex}-${faceIndex}`,
        points: points.map(({ x, y }) => `${x},${y}`).join(' '),
        depth: points.reduce((sum, point) => sum + point.depth, 0) / points.length,
        color,
        seam: false,
        shade: faceIndex === 0 ? 0 : faceIndex % 2 ? 0.24 : 0.11,
      }];
    });
  });
  const padding = Math.max(maxX - minX, maxY - minY) * 0.09;
  const viewBox = [minX - padding, minY - padding, maxX - minX + 2 * padding, maxY - minY + 2 * padding].join(' ');
  return { faces: faces.sort((a, b) => a.depth - b.depth), viewBox };
}
