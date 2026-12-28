import { describe, expect, it } from 'vitest';
import type { GridSettings, PropElement, PropType } from '../../../types';
import { buildAssetPreview } from '../assetPreview';
import { BUILDING_VARIANT_HEIGHT_M, scenePropPreview, type SceneBox } from '../scenePropPreview';

const scene = (propType: PropType, extra: Partial<Parameters<typeof scenePropPreview>[0]> = {}): SceneBox[] => {
  const boxes = scenePropPreview({
    propType, widthMm: 12000, depthMm: 9000, color: '#94a3b8', ...extra,
  });
  expect(boxes, propType).not.toBeNull();
  return boxes as SceneBox[];
};
const topOf = (boxes: SceneBox[]): number => Math.max(...boxes.map((b) => b.top));

describe('scenePropPreview buildings', () => {
  it('gives every building variant its own real height over 10m', () => {
    const heights = Object.entries(BUILDING_VARIANT_HEIGHT_M).map(([variant, metres]) => {
      const boxes = scene('building', { variant });
      expect(topOf(boxes)).toBeCloseTo(metres * 1000, -2);
      expect(boxes.length).toBeGreaterThan(8); // body + window bands + roof, not one slab
      return metres;
    });
    expect(new Set(heights).size).toBe(heights.length);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(10);
  });

  it('defaults an unset building variant to residential height', () => {
    expect(topOf(scene('building'))).toBeCloseTo(BUILDING_VARIANT_HEIGHT_M.residential * 1000, -2);
  });

  it('height3dM overrides the variant default, floors is next', () => {
    expect(topOf(scene('building', { variant: 'office', height3dM: 60 }))).toBeCloseTo(60000, -2);
    expect(topOf(scene('building', { variant: 'office', floors: 4 }))).toBeCloseTo(12000, -2);
    expect(topOf(scene('building', { variant: 'office', height3dM: 60, floors: 4 }))).toBeCloseTo(60000, -2);
    expect(topOf(scene('house', { height3dM: 12 }))).toBeCloseTo(12000, -2);
  });

  it('building variants differ in colour, not just height', () => {
    const bodies = ['residential', 'office', 'hospital', 'school', 'factory'].map((variant) =>
      scene('building', { variant })[0].color);
    expect(new Set(bodies).size).toBe(bodies.length);
  });
});

describe('scenePropPreview ground and nature', () => {
  it('keeps ground markings thin', () => {
    for (const propType of ['crosswalk', 'intersection', 'lawn', 'plaza', 'parking_space',
      'river', 'lake', 'farmland', 'beach', 'railway'] as const) {
      expect(topOf(scene(propType)), propType).toBeLessThan(600);
    }
    // Stripes: more than a single slab, alternating colours.
    const crosswalk = scene('crosswalk', { widthMm: 7000, depthMm: 3500 });
    expect(crosswalk.length).toBeGreaterThan(3);
    expect(new Set(crosswalk.map((b) => b.color)).size).toBeGreaterThan(1);
  });

  it('builds trees from trunk plus canopy, per variant', () => {
    for (const variant of ['broadleaf', 'pine', 'palm', 'willow', 'bare', 'cherry']) {
      const boxes = scene('tree', { variant, widthMm: 5000, depthMm: 5000 });
      expect(boxes.length, variant).toBeGreaterThan(2);
      expect(Math.min(...boxes.map((b) => b.bottom)), variant).toBe(0);
      expect(topOf(boxes), variant).toBeGreaterThan(6000);
      // A narrow trunk at the centre reaching up from the ground.
      expect(boxes.some((b) => b.bottom === 0 && b.w < 600 && b.top > 1500), variant).toBe(true);
    }
    const pine = topOf(scene('tree', { variant: 'pine', widthMm: 5000, depthMm: 5000 }));
    const broadleaf = topOf(scene('tree', { variant: 'broadleaf', widthMm: 5000, depthMm: 5000 }));
    expect(pine).toBeGreaterThan(broadleaf);
  });
});

describe('scenePropPreview coverage', () => {
  it('returns null for unknown or already-modelled types so callers fall back', () => {
    for (const propType of ['sofa', 'bed', 'wardrobe', 'car', 'gun', 'box'] as const) {
      expect(scenePropPreview({ propType, widthMm: 1000, depthMm: 1000, color: '#888' }), propType).toBeNull();
    }
    expect(scenePropPreview({
      propType: 'not_a_prop' as PropType, widthMm: 1000, depthMm: 1000, color: '#888',
    })).toBeNull();
  });

  it('gives street structures and missing vehicles real heights', () => {
    const tall: [PropType, number][] = [
      ['street_lamp', 6000], ['traffic_light', 3400], ['tower_crane', 29000],
      ['lighthouse', 21000], ['chimney', 29000], ['water_tower', 17000],
      ['power_pole', 10000], ['bus', 2900], ['fire_truck', 3300], ['container', 2500],
      ['bridge', 6000], ['scaffolding', 8500], ['billboard', 6000], ['fence', 1400],
      ['bench', 900], ['fridge', 1800], ['piano', 1400], ['elevator', 2600],
    ];
    for (const [propType, minTop] of tall) {
      expect(topOf(scene(propType, { widthMm: 3000, depthMm: 6000 })), propType).toBeGreaterThan(minTop);
    }
  });

  it('every emitted box is well-formed', () => {
    const types: PropType[] = ['building', 'house', 'warehouse', 'shopfront', 'barn', 'public_toilet',
      'tree', 'palm_tree', 'bus', 'train', 'boat', 'street_lamp', 'bus_stop', 'gate', 'fountain',
      'statue', 'overpass', 'tunnel', 'windmill', 'crosswalk', 'swimming_pool', 'fridge', 'piano',
      'elevator', 'bunk_bed', 'wheelchair', 'gas_station', 'subway_entrance', 'escalator'];
    for (const propType of types) {
      for (const box of scene(propType, { widthMm: 4000, depthMm: 5000 })) {
        expect(box.w, propType).toBeGreaterThan(0);
        expect(box.d, propType).toBeGreaterThan(0);
        expect(box.top, propType).toBeGreaterThan(box.bottom);
        expect(box.color, propType).toMatch(/^#/);
      }
    }
  });
});

describe('buildAssetPreview scene props', () => {
  const grid: GridSettings = { unit: 'm', pixelsPerUnit: 100, size: 20, snap: true, showGrid: true };
  const building: PropElement = {
    id: 'b1', type: 'prop', name: 'Building', x: 0, y: 0, rotation: 0,
    width: 420, height: 300, propType: 'building', variant: 'office', color: '#94a3b8',
  };

  it('renders an office building at full height instead of a flat slab', () => {
    const solids = buildAssetPreview([building], undefined, grid);
    const points = solids.flatMap(({ corners }) => corners);
    expect(solids.length).toBeGreaterThan(8);
    expect(Math.max(...points.map(({ z }) => z))).toBeCloseTo(45000, -2);
    expect(Math.min(...points.map(({ z }) => z))).toBeCloseTo(0);
  });

  it('honours height3dM and floors from the element', () => {
    const byMetres = buildAssetPreview([{ ...building, height3dM: 30 }], undefined, grid);
    expect(Math.max(...byMetres.flatMap(({ corners }) => corners.map(({ z }) => z)))).toBeCloseTo(30000, -2);
    const byFloors = buildAssetPreview([{ ...building, floors: 3 }], undefined, grid);
    expect(Math.max(...byFloors.flatMap(({ corners }) => corners.map(({ z }) => z)))).toBeCloseTo(9000, -2);
  });
});
