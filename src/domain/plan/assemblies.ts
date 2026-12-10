import { classroomElements, CLASSROOM_REFERENCE_UNITS_PER_METRE, CLASSROOM_STUDENT_DESK_WIDTH } from './classroomAssembly';
import { ACTOR_MARKER_WIDTH_UNITS } from './actorMarker';
import { convertLength } from '../units';
import { createId } from '../ids';
import type { CameraElement, FloorPlanElement, GridSettings, PlanGroup, PropElement, ShapeElement, WallElement } from '../../types';

export interface AssemblyDefinition {
  id: string;
  name: string;
  keywords?: string;
  category: 'custom' | 'builtin';
  elements: FloorPlanElement[];
}

/**
 * Serialize a selection into an assembly definition. Element positions are
 * normalized so the template's bounding-box top-left sits at the origin.
 */
export const buildAssemblyFromElements = (name: string, elements: FloorPlanElement[]): AssemblyDefinition | null => {
  if (elements.length === 0) return null;
  const clones = JSON.parse(JSON.stringify(elements)) as FloorPlanElement[];
  let minX = Infinity;
  let minY = Infinity;
  clones.forEach((el) => {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
  });
  if (!Number.isFinite(minX)) return null;
  clones.forEach((el) => {
    el.x -= minX;
    el.y -= minY;
    if ('x2' in el) el.x2 -= minX;
    if ('y2' in el) el.y2 -= minY;
  });
  return {
    id: createId('assembly'),
    name: name.trim() || 'Untitled Assembly',
    category: 'custom',
    elements: clones,
  };
};

const propTemplate = (
  id: string,
  name: string,
  propType: PropElement['propType'],
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  rotation = 0
): PropElement => ({
  id,
  type: 'prop',
  name,
  propType,
  x,
  y,
  rotation,
  locked: false,
  width,
  height,
  color,
});

const shapeTemplate = (
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  label?: string
): ShapeElement => ({
  id,
  type: 'shape',
  name,
  shapeType: 'rectangle',
  x,
  y,
  rotation: 0,
  locked: false,
  width,
  height,
  color: '#1e293b',
  filled: true,
  opacity: 0.85,
  strokeColor: '#38bdf8',
  strokeWidth: 2,
  strokeOpacity: 1,
  dashStyle: 'solid',
  cornerRadius: 4,
  ...(label ? { label } : {}),
});

const cameraTemplate = (id: string, name: string, x: number, y: number, rotation: number): CameraElement => ({
  id,
  type: 'camera',
  name,
  x,
  y,
  rotation,
  locked: false,
  cameraLabel: 'A',
  color: '#0ea5e9',
  focalLength: 35,
  sensorFormat: 'Super35',
  fovAngle: 54.4,
  aspectRatio: '16:9',
  cameraHeight: 'Eye Level',
  rigType: 'Tripod',
  throwDistance: 280,
  path: [],
  associatedShotId: undefined,
});

/** Built-in examples so the concept is visible without any setup (plan §6.5). */
const CLASSROOM_ID = 'assembly-builtin-classroom';
export const BUILT_IN_ASSEMBLIES: AssemblyDefinition[] = [
  { id: CLASSROOM_ID, name: 'Classroom · 24 seats', keywords: 'klassenzimmer schulzimmer schulklasse schule school chairs desks', category: 'builtin', elements: classroomElements },
  {
    id: 'assembly-builtin-interview',
    name: 'Interview Setup',
    category: 'builtin',
    elements: [
      propTemplate('tpl-interview-chair-a', 'Chair A', 'director_chair', -70, -30, 45, 45, '#1e293b'),
      propTemplate('tpl-interview-chair-b', 'Chair B', 'director_chair', 25, -30, 45, 45, '#1e293b'),
      cameraTemplate('tpl-interview-cam', 'Interview Cam', -22, 180, 180),
    ],
  },
  {
    id: 'assembly-builtin-video-village',
    name: 'Video Village',
    category: 'builtin',
    elements: [
      propTemplate('tpl-village-cart', 'Camera Cart', 'camera_cart', -55, 20, 110, 55, '#475569'),
      shapeTemplate('tpl-village-monitor-a', 'Monitor 1', -100, -50, 80, 60, 'MON 1'),
      shapeTemplate('tpl-village-monitor-b', 'Monitor 2', 5, -50, 80, 60, 'MON 2'),
    ],
  },
];

/** Bounding box helpers over the subset of geometry assemblies care about. */
const assemblyBounds = (elements: FloorPlanElement[]) => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  elements.forEach((el) => {
    const x2 = (el as Partial<WallElement>).x2;
    const y2 = (el as Partial<WallElement>).y2;
    const width = (el as Partial<ShapeElement>).width;
    const height = (el as Partial<ShapeElement>).height;
    minX = Math.min(minX, el.x, x2 ?? el.x);
    minY = Math.min(minY, el.y, y2 ?? el.y);
    maxX = Math.max(maxX, el.x, x2 ?? (width ? el.x + width : el.x));
    maxY = Math.max(maxY, el.y, y2 ?? (height ? el.y + height : el.y));
  });
  if (!Number.isFinite(minX)) return { cx: 0, cy: 0 };
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
};

export function placeAssembly(definition: AssemblyDefinition, grid: GridSettings, center: { x: number; y: number }) {
  const clones = JSON.parse(JSON.stringify(definition.elements)) as FloorPlanElement[];
  if (definition.id === CLASSROOM_ID) {
    const gridScale = grid.pixelsPerUnit * convertLength(1, 'm', grid.unit) / CLASSROOM_REFERENCE_UNITS_PER_METRE;
    // At coarse plan scales, the fixed-size actor marker still needs to fit at a desk.
    const scale = Math.max(gridScale, ACTOR_MARKER_WIDTH_UNITS / CLASSROOM_STUDENT_DESK_WIDTH);
    for (const element of clones) {
      element.x *= scale;
      element.y *= scale;
      if ('width' in element) element.width *= scale;
      if ('height' in element) element.height *= scale;
      if (element.type === 'window') element.depth *= scale;
      if (element.type === 'wall') {
        element.x2 *= scale;
        element.y2 *= scale;
        element.thickness *= scale;
      }
    }
  }
  // Fresh globally-unique ids for every inserted element.
  const ids = new Map(clones.map(({ id }) => [id, createId('el')]));
  clones.forEach((el) => {
    el.id = ids.get(el.id) ?? el.id;
    if (el.type === 'camera') delete el.associatedShotId;
    if ((el.type === 'door' || el.type === 'window') && el.hostWallId) {
      el.hostWallId = ids.get(el.hostWallId) ?? null;
    }
  });
  // Center the assembly on the currently visible canvas area.
  const bounds = assemblyBounds(clones);
  const dx = Math.round(center.x - bounds.cx);
  const dy = Math.round(center.y - bounds.cy);
  clones.forEach((el) => {
    el.x += dx;
    el.y += dy;
    const wall = el as Partial<WallElement>;
    if (typeof wall.x2 === 'number') wall.x2 += dx;
    if (typeof wall.y2 === 'number') wall.y2 += dy;
  });

  const childIds = clones.map((el) => el.id);
  const group: PlanGroup = {
    id: createId('group'),
    name: definition.name,
    childIds,
  };

  return { elements: clones, group };
}
