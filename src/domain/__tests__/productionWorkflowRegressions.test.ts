import { describe, expect, it } from 'vitest';
import { createProject } from '../../utils/projectLibrary';
import { migrateProject } from '../migrations';
import { validateProject } from '../validation';
import { deriveSceneEquipment } from '../../utils/equipmentList';
import { filterManifest } from '../equipment/manifestFilter';
import { posePlanElements } from '../plan/poseAtBeat';
import { classroomElements } from '../plan/classroomAssembly';
import { BUILT_IN_ASSEMBLIES, placeAssembly } from '../plan/assemblies';
import { ACTOR_MARKER_WIDTH_UNITS } from '../plan/actorMarker';
import { buildPlanArchitecture } from '../plan/planArchitecture';
import { changeGridDisplayUnit, formatPlanDistance } from '../plan/gridUnits';
import type { CameraElement, FloorPlanElement, GridSettings } from '../../types';

const camera: CameraElement = {
  id: 'camera-1', type: 'camera', name: 'Camera A', cameraLabel: 'A', x: 60, y: 30, rotation: 0,
  color: '#333333', focalLength: 35, sensorFormat: 'Super35', fovAngle: 40, aspectRatio: '16:9',
  cameraHeight: 'Eye Level', rigType: 'Tripod', throwDistance: 200, path: [],
};
const grid: GridSettings = { unit: 'm', pixelsPerUnit: 30, size: 30, snap: true, showGrid: true };

describe('production file and plan regressions', () => {
  it('migrates a schema 42 project whose camera still points to a removed shot', () => {
    const source = createProject({ title: 'Saved production' });
    source.schemaVersion = 42;
    const setup = source.setups[0];
    setup.elements = [{ ...camera, associatedShotId: 'deleted-shot' }];
    setup.shots = [];
    const { project } = migrateProject(source);
    expect(project.schemaVersion).toBe(53);
    expect(project.setups[0].elements[0]).toEqual(camera);
    expect(validateProject(project).filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(source.setups[0].elements[0]).toMatchObject({ associatedShotId: 'deleted-shot' });
    expect(migrateProject(project).project).toEqual(project);
  });

  it('excludes a derived item and allows a gear-only or props-only manifest', () => {
    const project = createProject({ title: 'Manifest' });
    const setup = project.setups[0];
    setup.elements = [camera];
    setup.shots = [];
    const derived = deriveSceneEquipment(setup);
    expect(derived.map(({ category }) => category)).toContain('camera');
    expect(derived.find((item) => item.category === 'camera' && item.isPackage)).toMatchObject({
      model: 'Generic camera', brand: '',
    });
    setup.customEquipment = [
      ...derived.map((item) => ({ ...item, excludedFromManifest: true })),
      { id: 'prop-ledger', name: 'Ledger', category: 'props', quantity: 1 },
      { id: 'gear-clamp', name: 'Clamp', category: 'grip', quantity: 1 },
    ];
    const manifest = deriveSceneEquipment(setup);
    expect(filterManifest(manifest, 'gear').map(({ id }) => id)).toEqual(['gear-clamp']);
    expect(filterManifest(manifest, 'props').map(({ id }) => id)).toEqual(['prop-ledger']);
    expect(setup.elements).toEqual([camera]);
    expect(validateProject(project).filter(({ severity }) => severity === 'error')).toEqual([]);
    setup.customEquipment.push({ id: 'broken-gear', name: 'Missing prop', category: 'props', elementId: 'missing-prop', quantity: 1 });
    expect(validateProject(project).filter(({ code }) => code === 'DANGLING_EQUIPMENT_ELEMENT')).toHaveLength(1);
  });

  it('uses the same group and element motion paths without mutating the plan', () => {
    const element = { ...camera, x: 0, y: 0, path: [{ id: 'key', beat: 3, x: 100, y: 0, rotation: 40 }] };
    const elements: FloorPlanElement[] = [element];
    const [frame] = posePlanElements(elements, undefined, 2);
    expect(frame).toMatchObject({ x: 50, y: 0, rotation: 20 });
    const [groupFrame] = posePlanElements(elements, [{
      id: 'group', name: 'Dolly', childIds: [camera.id], basePivot: { x: 0, y: 0 },
      path: [{ id: 'group-key', beat: 3, x: 0, y: 100, rotation: 0 }],
    }], 3);
    expect(groupFrame).toMatchObject({ x: 100, y: 100, rotation: 40 });
    expect(elements[0]).toMatchObject({ x: 0, y: 0, rotation: 0 });
  });

  it('includes 24 student places and a functional doorway in the classroom assembly', () => {
    expect(classroomElements.filter((element) => element.name.startsWith('Student chair'))).toHaveLength(24);
    expect(classroomElements.filter((element) => element.name.startsWith('Student desk'))).toHaveLength(24);
    const architecture = buildPlanArchitecture(classroomElements, undefined, grid);
    expect(architecture?.walls.map(({ lengthMm }) => Math.round(lengthMm))).toEqual([9000, 8000, 9000, 8000]);
    expect(architecture?.openingCount).toBe(4);
  });

  it('places silent furniture at actor scale on both metric and imperial grids', () => {
    const classroom = BUILT_IN_ASSEMBLIES.find(({ name }) => name.startsWith('Classroom'))!;
    const place = (settings: GridSettings) => placeAssembly(classroom, settings, { x: 0, y: 0 }).elements;
    const placed = place(grid);
    const furniture = placed.filter((element) => element.type === 'prop');
    const desks = furniture.filter(({ name }) => name.startsWith('Student desk'));
    expect(desks).toHaveLength(24);
    expect(desks.every(({ width }) => width >= ACTOR_MARKER_WIDTH_UNITS)).toBe(true);
    expect(furniture.every(({ showLabel, name }) => showLabel === false && name !== '')).toBe(true);
    const imperial = { ...grid, ...changeGridDisplayUnit(grid, 'ft') };
    expect(buildPlanArchitecture(placed, undefined, grid)?.walls[0].lengthMm)
      .toBeCloseTo(buildPlanArchitecture(place(imperial), undefined, imperial)?.walls[0].lengthMm ?? 0);
    const detailed = { ...grid, pixelsPerUnit: 80 };
    expect(buildPlanArchitecture(place(detailed), undefined, detailed)).toMatchObject({
      walls: [{ lengthMm: 9000 }, { lengthMm: 8000 }, { lengthMm: 9000 }, { lengthMm: 8000 }], openingCount: 4,
    });
  });

  it('preserves calibration when changing displayed units and reports unknown scales', () => {
    const imperial = { ...grid, ...changeGridDisplayUnit(grid, 'ft') };
    expect(formatPlanDistance(390, grid)).toBe('13.0 m');
    expect(formatPlanDistance(390, imperial)).toBe('42.7 ft');
    const wall: FloorPlanElement = { id: 'wall', name: 'Wall', type: 'wall', x: 0, y: 0, x2: 390, y2: 0, rotation: 0, thickness: 5 };
    expect(buildPlanArchitecture([wall], undefined, grid)?.walls[0].lengthMm).toBeCloseTo(13_000);
    expect(buildPlanArchitecture([wall], undefined, imperial)?.walls[0].lengthMm).toBeCloseTo(13_000);
    expect(changeGridDisplayUnit(imperial, 'm').pixelsPerUnit).toBeCloseTo(30);
    expect(formatPlanDistance(390, { ...grid, pixelsPerUnit: 0 })).toBe('Unknown');
  });
});
