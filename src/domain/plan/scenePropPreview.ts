import type { PropType } from '../../types';

/**
 * Massing models for the scene floor-plan prop catalogue (buildings, street
 * furniture, landscape, vehicles and indoor items that have no dedicated
 * model elsewhere). Returns local box specs in millimetres — footprint
 * centred on the origin, +Y towards the back of the plan symbol — which
 * assetPreview places/rotates, so this module needs no renderer types.
 *
 * Heights are real-world metres, independent of the plan footprint: a
 * building drawn small on the plan is still a full-height building in 3D.
 * `height3dM` wins, then `floors * 3m`, then the variant default below.
 * Ground markings (crosswalk, lawn, river…) stay thin layers and ignore
 * the height override. Unknown / already-modelled types return null so the
 * caller falls through to its existing models.
 */
export interface SceneBox {
  w: number;
  d: number;
  bottom: number;
  top: number;
  color: string;
  offsetX?: number;
  offsetY?: number;
  round?: boolean;
  /** Plan-plane rotation of this box, radians. */
  heading?: number;
}

export interface ScenePropInput {
  propType: PropType;
  variant?: string;
  /** Plan footprint in millimetres. */
  widthMm: number;
  depthMm: number;
  color: string;
  height3dM?: number;
  floors?: number;
}

/** Default 3D height per building variant, metres. */
export const BUILDING_VARIANT_HEIGHT_M: Readonly<Record<string, number>> = {
  residential: 18,
  office: 45,
  hotel: 36,
  hospital: 24,
  school: 15,
  mall: 12,
  factory: 10,
};

const GLASS = '#7fa3b8';
const GLASS_DARK = '#4d6b7d';
const METAL = '#8b96a1';
const DARK = '#333a42';
const CONCRETE = '#b6bcc0';
const WHITE = '#eef1f2';
const WOOD = '#9a6b42';
const WOOD_DARK = '#6f4a2c';
const LEAF = '#3e7d46';
const LEAF_DARK = '#2f6338';
const TRUNK = '#6e4f33';
const ASPHALT = '#4a4f55';
const WATER = '#4d8fb8';

export function scenePropPreview(input: ScenePropInput): SceneBox[] | null {
  const W = Math.max(40, input.widthMm);
  const D = Math.max(40, input.depthMm);
  const paint = input.color || '#94a3b8';
  const variant = input.variant ?? '';
  const boxes: SceneBox[] = [];

  /** Resolved height in mm for a structure whose default is `defaultM`. */
  const H = (defaultM: number): number => {
    if (input.height3dM && Number.isFinite(input.height3dM) && input.height3dM > 0) return input.height3dM * 1000;
    if (input.floors && Number.isFinite(input.floors) && input.floors > 0) return input.floors * 3000;
    return defaultM * 1000;
  };

  const add = (w: number, d: number, bottom: number, top: number, color: string,
    offsetX = 0, offsetY = 0, round = false, heading = 0): void => {
    if (w <= 0 || d <= 0 || top <= bottom) return;
    boxes.push({ w, d, bottom, top, color, offsetX, offsetY, round, heading });
  };
  /** Full-footprint block from the ground (or `bottom`) to `top`. */
  const slab = (top: number, color: string, inset = 0, bottom = 0, round = false): void =>
    add(W - inset * 2, D - inset * 2, bottom, top, color, 0, 0, round);
  /** Thin ground layer; markings sit on top of each other in 10mm steps. */
  const ground = (color: string, top = 30, inset = 0, round = false): void => slab(top, color, inset, 0, round);
  const post = (x: number, y: number, top: number, color: string, size = 90, bottom = 0): void =>
    add(size, size, bottom, top, color, x, y);
  const cornerPosts = (top: number, color: string, size = 90, inset = 120): void => {
    for (const sx of [-1, 1]) for (const sy of [-1, 1])
      post(sx * (W / 2 - inset), sy * (D / 2 - inset), top, color, size);
  };
  /** Stepped pitched roof (ridge along X) from `wallTop` up to `top`. */
  const pitchedRoof = (wallTop: number, top: number, color: string, overhang = 150): void => {
    const layers = 4;
    for (let i = 0; i < layers; i++) {
      const t = i / layers;
      add(W + overhang * 2, (D + overhang * 2) * (1 - t * 0.82),
        wallTop + (top - wallTop) * t, wallTop + (top - wallTop) * (t + 1 / layers), color);
    }
  };
  /** Horizontal window bands on all four facades, one per floor (capped). */
  const windowBands = (bodyTop: number, glass: string, floorM = 3): void => {
    const floors = Math.max(1, Math.min(12, Math.round(bodyTop / (floorM * 1000))));
    const floorH = bodyTop / floors;
    for (let i = 0; i < floors; i++) {
      const bottom = i * floorH + floorH * 0.32;
      const top = i * floorH + floorH * 0.78;
      add(W * 0.92, 50, bottom, top, glass, 0, -D / 2 - 10);
      add(W * 0.92, 50, bottom, top, glass, 0, D / 2 + 10);
      add(50, D * 0.92, bottom, top, glass, -W / 2 - 10, 0);
      add(50, D * 0.92, bottom, top, glass, W / 2 + 10, 0);
    }
  };
  /** Staircase of solid steps ascending towards +Y, full width. */
  const steps = (top: number, color: string, count = 8, width = W): void => {
    for (let i = 0; i < count; i++)
      add(width, D / count, 0, top * (i + 1) / count, color, 0, -D / 2 + D * (i + 0.5) / count);
  };
  /** Cabinet/appliance block with a top slab and a front detail strip. */
  const cabinet = (heightM: number, color: string, detail = DARK): void => {
    const h = H(heightM);
    slab(h - 40, color, 10);
    add(W, D, h - 40, h, detail);
    add(W * 0.86, 30, h * 0.18, h * 0.82, detail, 0, -D / 2 - 5);
  };

  // ---------------------------------------------------------------- buildings
  const building = (): void => {
    const palette: Record<string, { body: string; glass: string; roof: string }> = {
      residential: { body: '#c9b6a2', glass: '#7d99ae', roof: '#8a6f5c' },
      office: { body: '#a7bccb', glass: '#5f87a3', roof: '#6b7f8f' },
      hotel: { body: '#dcc9a8', glass: '#87a7ba', roof: '#7a6248' },
      hospital: { body: '#e9edee', glass: '#8fb6c4', roof: '#b9c4c6' },
      school: { body: '#c08552', glass: '#9db8c6', roof: '#7c4a34' },
      mall: { body: '#cfd4d8', glass: '#6f96ad', roof: '#9aa4ab' },
      factory: { body: '#aeb6ba', glass: '#7d97a5', roof: '#7e8a90' },
    };
    const kind = palette[variant] ? variant : 'residential';
    const { body, glass, roof } = palette[kind];
    const h = H(BUILDING_VARIANT_HEIGHT_M[kind]);
    const parapet = Math.min(350, h * 0.04);

    if (kind === 'office') {
      // Glass curtain wall: glass body, vertical mullions, crown slab.
      slab(h - parapet, glass, 60);
      const mullions = Math.max(4, Math.min(18, Math.round(W / 900)));
      for (let i = 0; i <= mullions; i++) {
        const x = -W / 2 + W * i / mullions;
        add(90, 60, 0, h - parapet, body, x, -D / 2 + 30);
        add(90, 60, 0, h - parapet, body, x, D / 2 - 30);
      }
      windowBands(h - parapet, GLASS_DARK, 3.6);
      add(W + 160, D + 160, h - parapet, h, roof);
      add(W * 0.4, D * 0.4, h - parapet - 900, h - parapet, roof); // plant room below crown line
      return;
    }
    if (kind === 'hotel') {
      // Podium + inset tower + roof sign band.
      const podium = Math.min(7000, h * 0.22);
      slab(podium, body);
      windowBands(podium, glass);
      add(W * 0.8, D * 0.8, podium, h - parapet, body);
      const towerFloors = Math.max(1, Math.min(10, Math.round((h - podium) / 3200)));
      for (let i = 0; i < towerFloors; i++) {
        const y = podium + (h - parapet - podium) * (i + 0.45) / towerFloors;
        add(W * 0.74, 50, y - 550, y + 550, glass, 0, -D * 0.4 - 10);
        add(W * 0.74, 50, y - 550, y + 550, glass, 0, D * 0.4 + 10);
      }
      add(W * 0.84, D * 0.84, h - parapet, h, roof);
      add(W * 0.5, 120, h - parapet - 1100, h - parapet - 200, '#b03a3a', 0, -D * 0.4 - 80);
      return;
    }
    if (kind === 'mall') {
      // Tall glazed ground floor, sign band, entrance canopy, roof plant.
      slab(h - parapet, body);
      add(W * 0.96, 60, 0, Math.min(5200, h * 0.45), glass, 0, -D / 2 - 15);
      add(W * 0.7, 140, h * 0.52, h * 0.52 + 1300, '#3f6f8f', 0, -D / 2 - 60);
      add(W * 0.55, 1600, 4200, 4500, roof, 0, -D / 2 - 800);
      windowBands(h - parapet, glass, 4.5);
      add(W + 200, D + 200, h - parapet, h, roof);
      add(W * 0.3, D * 0.35, h - parapet - 1200, h - parapet, METAL, -W * 0.25, 0);
      add(W * 0.22, D * 0.3, h - parapet - 900, h - parapet, METAL, W * 0.28, D * 0.15);
      return;
    }
    if (kind === 'factory') {
      // Sawtooth roof ridges + corner chimney reaching the full height.
      const wallTop = h * 0.68;
      slab(wallTop, body);
      windowBands(wallTop, glass, 3.4);
      add(W * 0.5, 80, 0, wallTop * 0.72, DARK, 0, -D / 2 - 20); // roller door
      const ridges = 3;
      for (let i = 0; i < ridges; i++) {
        const y = -D / 2 + D * (i + 0.5) / ridges;
        add(W, D / ridges * 0.55, wallTop, h * 0.86, roof, 0, y - D / ridges * 0.18);
        add(W * 0.98, 60, wallTop + 200, h * 0.84, glass, 0, y + D / ridges * 0.22);
      }
      add(900, 900, 0, h, '#9a5a4a', W / 2 - 700, D / 2 - 700, true);
      add(980, 980, h - 500, h, DARK, W / 2 - 700, D / 2 - 700, true);
      return;
    }
    if (kind === 'school') {
      const wallTop = h * 0.82;
      slab(wallTop, body);
      windowBands(wallTop, glass);
      pitchedRoof(wallTop, h, roof);
      add(W * 0.22, 70, 0, 3400, WOOD_DARK, 0, -D / 2 - 20); // entrance
      add(W * 0.3, 1200, 3400, 3650, roof, 0, -D / 2 - 600); // porch
      add(70, 70, 0, h * 0.92, METAL, W * 0.38, -D / 2 - 900); // flag pole
      add(1100, 40, h * 0.92 - 650, h * 0.92, '#c0392b', W * 0.38 + 585, -D / 2 - 900);
      return;
    }
    // residential / hospital: slab block, parapet, roof plant.
    slab(h - parapet, body);
    windowBands(h - parapet, glass);
    add(W + 180, D + 180, h - parapet, h, roof);
    add(W * 0.32, D * 0.4, h - parapet - 1000, h - parapet, roof, -W * 0.2, D * 0.1);
    if (kind === 'residential') {
      // Balcony slabs stacked on the front facade.
      const levels = Math.max(1, Math.min(6, Math.floor(h / 3000) - 1));
      for (let i = 1; i <= levels; i++)
        add(W * 0.8, 700, i * 3000 - 250, i * 3000 - 80, CONCRETE, 0, -D / 2 - 350);
      add(W * 0.24, 70, 0, 3000, WOOD_DARK, 0, -D / 2 - 20);
    } else {
      // hospital: red cross on the facade + flat roof cross marking.
      const cy = h - parapet - 2600;
      add(500, 90, cy - 1500, cy + 1500, '#c0392b', W * 0.32, -D / 2 - 60);
      add(1500, 90, cy - 500, cy + 500, '#c0392b', W * 0.32, -D / 2 - 60);
      add(W * 0.3, 80, 0, 4200, glass, 0, -D / 2 - 25);
      add(W * 0.55, 1800, 4400, 4650, CONCRETE, 0, -D / 2 - 900); // ambulance canopy
    }
  };

  const houseLike = (defaultM: number, body: string, roof: string, opts: { garage?: boolean; door?: string } = {}): void => {
    const h = H(defaultM);
    const wallTop = h * 0.58;
    slab(wallTop, body);
    pitchedRoof(wallTop, h, roof);
    windowBands(wallTop, GLASS, Math.max(2.6, wallTop / 2000));
    add(Math.min(1100, W * 0.16), 70, 0, Math.min(2300, wallTop * 0.8), opts.door ?? WOOD_DARK, -W * 0.22, -D / 2 - 20);
    add(550, 550, wallTop, h * 0.96, '#9a5a4a', W * 0.3, D * 0.12); // chimney
    if (opts.garage) {
      add(W * 0.34, D * 0.55, 0, wallTop * 0.72, body, W * 0.31, -D * 0.2);
      add(W * 0.3, 70, 0, wallTop * 0.6, METAL, W * 0.31, -D * 0.2 - D * 0.28);
    }
  };

  // ------------------------------------------------------------------- nature
  const tree = (kind: string): void => {
    const canopy = Math.min(W, D);
    if (kind === 'pine') {
      const h = H(11);
      add(320, 320, 0, h * 0.3, TRUNK, 0, 0, true);
      for (let i = 0; i < 4; i++) {
        const t = i / 4;
        add(canopy * (1 - t * 0.68), canopy * (1 - t * 0.68), h * (0.22 + t * 0.55), h * (0.5 + t * 0.5), LEAF_DARK, 0, 0, true);
      }
    } else if (kind === 'palm') {
      const h = H(9);
      for (let i = 0; i < 5; i++) // leaning segmented trunk
        add(300, 300, h * i / 5, h * (i + 1) / 5, '#8a6f4d', i * canopy * 0.045, 0, true);
      const topX = canopy * 0.18;
      for (let i = 0; i < 7; i++) // fronds fanning out in plan
        add(canopy * 0.95, 260, h - 350, h - 120, LEAF, topX, 0, false, i * Math.PI * 2 / 7);
      add(520, 520, h - 620, h - 300, '#7a5c33', topX, 0, true); // coconut cluster
    } else if (kind === 'bare') {
      const h = H(7.5);
      add(380, 380, 0, h * 0.62, '#5d4630', 0, 0, true);
      for (let i = 0; i < 6; i++)
        add(canopy * 0.62, 110, h * (0.55 + (i % 3) * 0.13), h * (0.62 + (i % 3) * 0.13), '#5d4630', 0, 0, false, i * Math.PI / 3);
      add(160, 160, h * 0.62, h, '#5d4630', 0, 0, true);
    } else if (kind === 'willow') {
      const h = H(8);
      add(450, 450, 0, h * 0.45, TRUNK, 0, 0, true);
      add(canopy, canopy, h * 0.38, h * 0.78, '#6f9e57', 0, 0, true); // drooping skirt
      add(canopy * 0.72, canopy * 0.72, h * 0.72, h, '#7fae63', 0, 0, true);
    } else { // broadleaf / cherry
      const h = H(7.5);
      const leaf = kind === 'cherry' ? '#e3a7bd' : LEAF;
      add(400, 400, 0, h * 0.42, TRUNK, 0, 0, true);
      add(canopy, canopy, h * 0.36, h * 0.72, leaf, 0, 0, true);
      add(canopy * 0.76, canopy * 0.76, h * 0.66, h * 0.94, leaf, canopy * 0.08, -canopy * 0.06, true);
      add(canopy * 0.46, canopy * 0.46, h * 0.88, h, kind === 'cherry' ? '#efc3d2' : LEAF_DARK, -canopy * 0.1, canopy * 0.08, true);
    }
  };

  // ----------------------------------------------------------------- vehicles
  // Length runs along +Y (plan depth), nose towards -Y, matching the glyphs.
  const wheels = (radius: number, axles: number[], track = W * 0.42): void => {
    for (const ay of axles) for (const sx of [-1, 1])
      add(260, radius * 2, 0, radius * 2, '#23272c', sx * track, ay * D);
  };
  const roadVehicle = (heightM: number, body: string, opts: {
    cabin?: number; // fraction of length that is glazed cabin at the nose
    box?: boolean; stripe?: string; roofGear?: string;
  } = {}): void => {
    const h = H(heightM);
    wheels(Math.min(520, h * 0.17), [-0.34, 0.34]);
    slab(h * 0.62, body, W * 0.04, Math.min(420, h * 0.16));
    if (opts.box) { // cargo box behind a short cab
      add(W * 0.92, D * 0.3, h * 0.4, h * 0.78, body, 0, -D * 0.33);
      add(W * 0.84, D * 0.24, h * 0.62, h * 0.76, GLASS_DARK, 0, -D * 0.35);
      add(W * 0.96, D * 0.64, h * 0.3, h, body, 0, D * 0.16);
    } else {
      const cabin = opts.cabin ?? 0.55;
      add(W * 0.88, D * cabin, h * 0.55, h, body, 0, -D / 2 + D * cabin / 2);
      add(W * 0.9, D * (cabin - 0.06), h * 0.66, h * 0.92, GLASS_DARK, 0, -D / 2 + D * cabin / 2);
      add(W * 0.88, D * cabin, h - 90, h, body, 0, -D / 2 + D * cabin / 2);
    }
    if (opts.stripe) for (const sx of [-1, 1])
      add(50, D * 0.9, h * 0.42, h * 0.56, opts.stripe, sx * (W / 2 - W * 0.03), 0);
    if (opts.roofGear) add(W * 0.4, D * 0.3, h, h + 220, opts.roofGear, 0, D * 0.1);
    add(W * 0.7, 60, h * 0.3, h * 0.42, '#fff0cc', 0, -D / 2 + 10); // headlights
  };
  const twoWheeler = (heightM: number, body: string, riderless = true): void => {
    const h = H(heightM);
    for (const ay of [-0.38, 0.38]) add(120, Math.min(680, D * 0.34), 0, Math.min(680, D * 0.34), '#23272c', 0, ay * D);
    add(W * 0.55, D * 0.62, h * 0.42, h * 0.68, body, 0, D * 0.02); // frame / body
    add(W * 0.5, D * 0.3, h * 0.68, h * 0.8, DARK, 0, D * 0.16); // seat
    add(W * 0.95, 90, h * 0.82, h * 0.9, METAL, 0, -D * 0.34); // handlebar
    add(90, 90, h * 0.4, h * 0.88, METAL, 0, -D * 0.36);
    if (!riderless) add(W * 0.6, D * 0.2, h * 0.8, h, body, 0, -D * 0.3); // fairing / screen
  };

  // ------------------------------------------------------- street & structures
  const lampPost = (): void => {
    const vintage = variant === 'vintage';
    const h = H(vintage ? 4.2 : 6.5);
    add(420, 420, 0, 500, DARK, 0, 0, true);
    add(150, 150, 0, h, vintage ? '#2f3a33' : METAL, 0, 0, true);
    if (variant === 'double') {
      add(2200, 110, h - 120, h, METAL);
      for (const sx of [-1, 1]) add(620, 260, h - 260, h - 60, '#ffe9b0', sx * 1050, 0);
    } else if (vintage) {
      add(480, 480, h - 700, h - 80, '#ffe9b0', 0, 0, true);
      add(620, 620, h - 120, h, '#2f3a33', 0, 0, true);
    } else {
      add(110, 1500, h - 120, h, METAL, 0, -700);
      add(300, 720, h - 280, h - 90, '#ffe9b0', 0, -1400);
    }
  };
  const fenceLike = (heightM: number, color: string, solid: boolean): void => {
    const h = H(heightM);
    if (solid) { slab(h, color, 0); add(W, Math.max(D, 160), h, h + 120, CONCRETE); return; }
    const posts = Math.max(2, Math.min(14, Math.round(W / 1800)));
    for (let i = 0; i <= posts; i++) post(-W / 2 + W * i / posts, 0, h, color, 110);
    add(W, 60, h - 160, h - 40, color);
    add(W, 60, h * 0.45, h * 0.45 + 110, color);
    if (variant === 'metal') { // vertical bars
      const bars = Math.max(4, Math.min(28, Math.round(W / 450)));
      for (let i = 0; i <= bars; i++) add(45, 45, 120, h - 160, color, -W / 2 + W * i / bars, 0);
    }
  };
  const bridgeLike = (defaultM: number, deck: string): void => {
    const h = H(defaultM);
    const deckY = h * 0.72;
    for (const px of [-0.32, 0.32]) add(700, D * 0.8, 0, deckY, CONCRETE, px * W, 0); // piers
    add(W, D, deckY, deckY + 450, deck);
    add(W, D * 0.82, deckY + 450, deckY + 510, ASPHALT);
    for (const sy of [-1, 1]) add(W, 160, deckY + 450, h, METAL, 0, sy * (D / 2 - 120)); // parapets
    if (variant === 'arch') {
      for (let i = 0; i < 9; i++) { // stepped arch ribs above the deck edges
        const t = (i + 0.5) / 9;
        const rise = Math.sin(t * Math.PI) * h * 0.55;
        for (const sy of [-1, 1])
          add(W / 9, 220, deckY + 450 + rise, deckY + 750 + rise, '#a34a3a', -W / 2 + W * t, sy * (D / 2 - 160));
      }
    } else if (variant === 'suspension' || variant === 'cable-stayed') {
      const towers = variant === 'suspension' ? [-0.28, 0.28] : [0];
      for (const tx of towers) {
        for (const sy of [-1, 1]) add(420, 420, deckY, h * 2.1, CONCRETE, tx * W, sy * (D / 2 - 260));
        add(360, D, h * 2.02, h * 2.1, CONCRETE, tx * W, 0);
        for (let i = 1; i <= 5; i++) for (const dir of [-1, 1]) { // stepped cables
          const x = tx * W + dir * i * W * 0.075;
          if (Math.abs(x) > W / 2) continue;
          add(70, 70, deckY + 450 + (h * 2.05 - deckY) * (1 - i / 6), h * 2.05, DARK, x, D / 2 - 260);
          add(70, 70, deckY + 450 + (h * 2.05 - deckY) * (1 - i / 6), h * 2.05, DARK, x, -D / 2 + 260);
        }
      }
    }
  };

  // ------------------------------------------------------------------- ground
  const stripedGround = (base: string, stripe: string, count: number, alongX: boolean, top = 40): void => {
    ground(base, top - 15);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      if (alongX) add(W / count * 0.55, D * 0.92, top - 15, top, stripe, -W / 2 + W * t, 0);
      else add(W * 0.92, D / count * 0.55, top - 15, top, stripe, 0, -D / 2 + D * t);
    }
  };

  switch (input.propType) {
    // ------------------------------------------------------------- buildings
    case 'building': building(); break;
    case 'house': {
      const spec: Record<string, [number, string, string]> = {
        detached: [7, '#e3d5c0', '#8a5a44'], villa: [9.5, '#efe6d4', '#6e4a3a'],
        cottage: [5.5, '#e8ddc8', '#7a6a4a'], townhouse: [10.5, '#cbb49c', '#5d4a3c'],
      };
      const [m, body, roof] = spec[variant] ?? spec.detached;
      houseLike(m, body, roof, { garage: variant === 'villa' || variant === 'detached' });
      break;
    }
    case 'barn': houseLike(variant === 'modern' ? 8 : 9, variant === 'modern' ? '#8b96a1' : '#a33b32',
      variant === 'modern' ? '#5d666e' : '#6e3a30', { door: WHITE });
      add(W * 0.34, 80, 0, H(9) * 0.42, WOOD_DARK, 0, -D / 2 - 30); // big barn door
      break;
    case 'warehouse': {
      const h = H(variant === 'open' ? 7 : variant === 'covered' ? 8 : 10);
      if (variant === 'open') {
        cornerPosts(h - 300, METAL, 220, 300);
        add(W + 200, D + 200, h - 300, h, '#7e8a90');
        slab(900, '#c9b18a', Math.min(W, D) * 0.18); // stored goods under the canopy
      } else {
        slab(h - 400, '#c3c9cc');
        windowBands(h - 400, GLASS, 3.6);
        add(W * 0.36, 90, 0, h * 0.55, DARK, -W * 0.18, -D / 2 - 25);
        add(W * 0.36, 90, 0, h * 0.55, DARK, W * 0.22, -D / 2 - 25);
        pitchedRoof(h - 400, h, '#7e8a90', 200);
      }
      break;
    }
    case 'shopfront': {
      const h = H(variant === 'vintage' ? 4.2 : 4.8);
      const body = variant === 'modern' ? '#3c4650' : variant === 'classic' ? '#d9c9ae' : '#7a4a3a';
      slab(h, body, 0);
      add(W * 0.92, 70, 0, h * 0.62, GLASS, 0, -D / 2 - 30); // shop glass
      add(W * 0.14, 90, 0, h * 0.62, DARK, W * 0.3, -D / 2 - 40); // door
      add(W, 160, h * 0.68, h * 0.9, variant === 'modern' ? '#2f6f8f' : '#8a3b32', 0, -D / 2 - 70); // sign band
      if (variant !== 'modern') // awning, stepped out over the pavement
        for (let i = 0; i < 3; i++)
          add(W * 0.94, 420, h * 0.62 - i * 130, h * 0.62 - i * 130 + 70, variant === 'classic' ? '#3e6b4f' : '#a34a3a', 0, -D / 2 - 220 - i * 380);
      break;
    }
    case 'public_toilet': {
      const h = H(variant === 'large' ? 3.6 : 3.1);
      slab(h - 300, '#cfd6d2', 40);
      add(W + 240, D + 240, h - 300, h, '#5d7a6e');
      const doors = variant === 'large' ? 4 : 2;
      for (let i = 0; i < doors; i++)
        add(W / doors * 0.55, 60, 0, 2100, '#4d6b5e', -W / 2 + W * (i + 0.5) / doors, -D / 2 - 20);
      add(W * 0.4, 80, h - 900, h - 450, '#2f6f8f', 0, -D / 2 - 40);
      break;
    }
    case 'greenhouse': {
      const h = H(4.2);
      slab(h * 0.55, variant === 'plastic' ? '#dfe9e4' : '#bcd6de', 40);
      pitchedRoof(h * 0.55, h, variant === 'plastic' ? '#e8f0ea' : '#a8c8d4', 60);
      for (let i = 0; i <= 6; i++) post(-W / 2 + W * i / 6, -D / 2 + 60, h * 0.55, METAL, 70);
      add(W * 0.9, D * 0.24, 0, 800, LEAF, 0, D * 0.22); // planting benches
      add(W * 0.9, D * 0.24, 0, 800, LEAF_DARK, 0, -D * 0.22);
      break;
    }
    case 'dog_house': houseLike(1.15, '#b08954', '#7a4a34'); break;
    case 'tent': {
      const h = H(variant === 'military' ? 2.6 : variant === 'yurt' ? 2.8 : 2.2);
      const cloth = variant === 'military' ? '#5d6b4a' : paint;
      if (variant === 'dome') {
        add(W, D, 0, h * 0.45, cloth, 0, 0, true);
        add(W * 0.78, D * 0.78, h * 0.45, h * 0.78, cloth, 0, 0, true);
        add(W * 0.44, D * 0.44, h * 0.78, h, cloth, 0, 0, true);
      } else if (variant === 'yurt') {
        add(W, D, 0, h * 0.62, '#e8e0d0', 0, 0, true);
        add(W * 0.8, D * 0.8, h * 0.62, h * 0.86, '#c0392b', 0, 0, true);
        add(W * 0.4, D * 0.4, h * 0.86, h, '#a93226', 0, 0, true);
      } else {
        slab(h * 0.5, cloth, 30);
        pitchedRoof(h * 0.5, h, cloth, 40);
      }
      add(Math.min(900, W * 0.3), 60, 0, h * 0.62, DARK, 0, -D / 2 - 10);
      break;
    }
    case 'canopy': case 'gazebo': case 'pergola': {
      const h = H(input.propType === 'gazebo' ? 3.4 : 2.9);
      cornerPosts(h - 200, input.propType === 'pergola' && variant === 'wood' ? WOOD_DARK : METAL, 120, 180);
      if (input.propType === 'gazebo') {
        slab(180, CONCRETE, -80);
        add(W * 0.9, 90, 700, 1150, WOOD, 0, D / 2 - 160); // bench rail
        add(W + 260, D + 260, h - 700, h - 420, '#7a4a34', 0, 0, variant === 'round');
        add(W * 0.62, D * 0.62, h - 420, h, '#8a5a44', 0, 0, variant === 'round');
      } else if (input.propType === 'pergola') {
        const slats = Math.max(4, Math.min(12, Math.round(D / 600)));
        for (let i = 0; i < slats; i++)
          add(W + 240, 140, h - 200, h, variant === 'wood' ? WOOD : METAL, 0, -D / 2 + D * (i + 0.5) / slats);
      } else {
        add(W + 240, D + 240, h - 220, h, paint, 0, 0, false);
        if (variant === 'folding') for (const sx of [-1, 1])
          add(80, D * 0.9, 0, h - 220, METAL, sx * (W / 2 - 160), 0);
      }
      break;
    }
    case 'market_stall': case 'newsstand': {
      const h = H(input.propType === 'newsstand' ? 2.9 : 2.7);
      if (input.propType === 'newsstand') slab(h - 350, '#4d6b7d', 50);
      else { add(W, D * 0.5, 0, 950, WOOD, 0, D * 0.18); cornerPosts(h - 250, WOOD_DARK, 90, 140); }
      if (variant !== 'open') { // striped awning
        const stripes = 6;
        for (let i = 0; i < stripes; i++)
          add(W / stripes, D + 500, h - 320, h - 160, i % 2 ? WHITE : '#b03a3a', -W / 2 + W * (i + 0.5) / stripes, -160);
      }
      add(W * 0.9, 60, 950, 1500, '#d9a441', 0, -D / 2 - 30); // goods / magazines
      break;
    }
    case 'phone_booth': {
      const h = H(2.6);
      const frame = variant === 'classic' ? '#b03a3a' : variant === 'glass' ? METAL : '#3c4650';
      cornerPosts(h - 350, frame, 110, 90);
      slab(h - 350, GLASS, 70);
      add(W + 120, D + 120, h - 350, h - 120, frame);
      add(W * 0.7, D * 0.7, h - 120, h, frame);
      add(W * 0.8, 60, h - 620, h - 380, WHITE, 0, -D / 2 - 30);
      break;
    }
    case 'subway_entrance': {
      ground(ASPHALT, 40);
      for (let i = 0; i < 5; i++) // stairs descending into the pit
        add(W * 0.62, D / 5, 0, 150 + i * 170, CONCRETE, 0, -D / 2 + D * (i + 0.5) / 5);
      for (const sx of [-1, 1]) add(90, D, 900, 1050, METAL, sx * W * 0.36, 0); // handrails
      if (variant === 'covered') {
        cornerPosts(2700, METAL, 110, 200);
        add(W + 200, D + 200, 2700, 2950, '#2f6f8f');
      }
      add(120, 120, 0, 3400, DARK, W * 0.42, -D / 2 + 200);
      add(760, 90, 2750, 3400, '#c0392b', W * 0.42, -D / 2 + 200); // metro sign
      break;
    }
    case 'gas_station': {
      ground(CONCRETE, 40);
      if (variant !== 'open') {
        cornerPosts(5000, METAL, 240, Math.min(W, D) * 0.16);
        add(W, D * 0.72, 5000, 5450, '#d8dde0', 0, -D * 0.08);
        add(W, 120, 4900, 5450, '#c0392b', 0, -D * 0.44);
      }
      for (const px of [-0.24, 0.24]) { // pump islands
        add(1600, 700, 40, 240, CONCRETE, px * W, -D * 0.08);
        add(650, 480, 240, 1650, WHITE, px * W, -D * 0.08);
        add(500, 60, 900, 1400, DARK, px * W, -D * 0.08 - 270);
      }
      add(W * 0.42, D * 0.3, 0, 3300, '#e3d5c0', -W * 0.24, D * 0.32); // kiosk
      add(W * 0.4, 70, 600, 2600, GLASS, -W * 0.24, D * 0.32 - D * 0.16);
      break;
    }
    case 'elevator': {
      const h = H(2.7);
      cornerPosts(h, METAL, 130, 110);
      add(W, D, h - 260, h, METAL);
      if (variant === 'glass') {
        slab(h - 260, GLASS, 90);
      } else {
        slab(h - 260, CONCRETE, 70);
        const doors = variant === 'double' ? 2 : 1;
        for (let i = 0; i < doors; i++) {
          const cx = doors === 1 ? 0 : (i === 0 ? -W * 0.24 : W * 0.24);
          add(W * 0.2, 70, 0, 2150, '#aeb8bf', cx - W * 0.105, -D / 2 - 15);
          add(W * 0.2, 70, 0, 2150, '#aeb8bf', cx + W * 0.105, -D / 2 - 15);
        }
      }
      break;
    }

    // ---------------------------------------------------------------- nature
    case 'tree': tree(variant || 'broadleaf'); break;
    case 'palm_tree': tree(variant === 'broadleaf' ? 'broadleaf' : 'palm'); break;
    case 'pine_tree': tree(variant === 'bare' ? 'bare' : 'pine'); break;
    case 'bush': {
      const h = H(1.1);
      add(W, D, 0, h * 0.62, LEAF, 0, 0, variant !== 'round');
      add(W * 0.74, D * 0.74, h * 0.55, h, LEAF_DARK, 0, 0, true);
      break;
    }
    case 'hedge': {
      const h = H(1.25);
      slab(h * 0.82, LEAF_DARK, 20);
      add(W, D * 0.82, h * 0.82, h, LEAF, 0, 0, variant === 'round');
      break;
    }
    case 'rock': {
      const h = H(variant === 'large' ? 2.4 : 1.2);
      add(W, D, 0, h * 0.55, '#8d9299', 0, 0, true);
      add(W * 0.68, D * 0.68, h * 0.5, h * 0.85, '#7c828a', W * 0.08, -D * 0.05, true);
      add(W * 0.4, D * 0.4, h * 0.8, h, '#9aa0a6', -W * 0.1, D * 0.08, true);
      break;
    }
    case 'hill': {
      const h = H(variant === 'large' ? 9 : 5);
      for (let i = 0; i < 4; i++) {
        const t = i / 4;
        add(W * (1 - t * 0.62), D * (1 - t * 0.62), h * t, h * (t + 0.28), i % 2 ? '#5d8a4e' : '#6b9a58', 0, 0, true);
      }
      break;
    }
    case 'cliff': {
      const h = H(13);
      for (let i = 0; i < 4; i++)
        add(W, D * (1 - i * 0.16), h * i / 4, h * (i + 1) / 4, i % 2 ? '#8a7a68' : '#97856f', 0, D * i * 0.07);
      add(W, D * 0.55, h - 200, h, '#6b9a58', 0, D * 0.2);
      break;
    }
    case 'cave': {
      const h = H(variant === 'large' ? 6 : 3.6);
      add(W, D, 0, h * 0.6, '#7c7264', 0, D * 0.08, true);
      add(W * 0.72, D * 0.72, h * 0.55, h, '#8a7f6e', 0, D * 0.14, true);
      add(W * 0.34, 160, 0, h * 0.52, '#14181c', 0, -D / 2 + 60, true); // dark mouth
      break;
    }
    case 'waterfall': {
      const h = H(11);
      add(W, D * 0.55, 0, h, '#7c828a', 0, D * 0.22);
      add(W * 0.42, 180, 0, h * 0.96, '#cfe8f2', 0, -D * 0.08); // falling sheet
      add(W * 0.7, D * 0.4, 0, 260, WATER, 0, -D * 0.28, true); // plunge pool
      add(W, D * 0.5, h - 250, h, '#6b9a58', 0, D * 0.24);
      break;
    }
    case 'campfire': {
      const s = variant === 'large' ? 1.5 : 1;
      add(W, D, 0, 160 * s, '#6e6257', 0, 0, true);
      for (let i = 0; i < 3; i++)
        add(W * 0.72, 130 * s, 120 * s, 300 * s, WOOD_DARK, 0, 0, false, i * Math.PI / 3);
      add(W * 0.4, D * 0.4, 260 * s, 780 * s, '#e07b2a', 0, 0, true);
      add(W * 0.22, D * 0.22, 700 * s, 1150 * s, '#f2b13c', 0, 0, true);
      break;
    }

    // --------------------------------------------------------------- vehicles
    case 'bus': roadVehicle(variant === 'coach' ? 3.5 : 3.05,
      variant === 'school-bus' ? '#e8a812' : variant === 'electric' ? '#3e8a6e' : paint, { cabin: 0.94 }); break;
    case 'minibus': roadVehicle(2.85, paint, { cabin: 0.9 }); break;
    case 'van': roadVehicle(2.6, paint, { box: variant === 'box-truck', cabin: 0.82 }); break;
    case 'pickup_truck': {
      const h = H(1.95);
      wheels(430, [-0.34, 0.34]);
      slab(h * 0.55, paint, W * 0.04, 330);
      add(W * 0.88, D * (variant === 'double' ? 0.42 : 0.3), h * 0.5, h, paint, 0, -D * 0.26);
      add(W * 0.9, D * 0.26, h * 0.64, h * 0.9, GLASS_DARK, 0, -D * 0.28);
      add(W * 0.86, D * 0.42, h * 0.55, h * 0.72, DARK, 0, D * 0.26); // open bed
      break;
    }
    case 'ambulance': roadVehicle(3.0, WHITE, { box: variant === 'box-truck', cabin: 0.8, stripe: '#c0392b', roofGear: '#2f6fdb' });
      add(90, 900, H(3.0) * 0.62, H(3.0) * 0.62 + 90, '#c0392b', W / 2 - W * 0.02, D * 0.15);
      break;
    case 'fire_truck': roadVehicle(3.4, '#b03028', { box: true, stripe: '#e8e0d0' });
      add(W * 0.34, D * 0.72, H(3.4) + 60, H(3.4) + 260, METAL, 0, D * 0.08); // ladder
      break;
    case 'food_truck': roadVehicle(3.05, paint, { box: true });
      add(70, D * 0.42, H(3.05) * 0.48, H(3.05) * 0.78, DARK, W / 2 - W * 0.01, D * 0.14); // serving hatch
      add(900, D * 0.46, H(3.05) * 0.8, H(3.05) * 0.8 + 80, '#b03a3a', W / 2 + 420, D * 0.14); // awning
      break;
    case 'motorcycle': twoWheeler(1.25, paint, variant !== 'sports'); break;
    case 'scooter': twoWheeler(1.2, paint, false); break;
    case 'bicycle': {
      const h = H(1.1);
      for (const ay of [-0.38, 0.38]) add(70, Math.min(700, D * 0.36), 0, Math.min(700, D * 0.36), DARK, 0, ay * D);
      add(70, D * 0.55, h * 0.55, h * 0.68, paint, 0, 0, false, 0); // top tube
      add(W * 0.8, 80, h * 0.9, h, METAL, 0, -D * 0.36);
      add(300, 340, h * 0.88, h * 0.98, DARK, 0, D * 0.24); // saddle
      break;
    }
    case 'train': {
      const h = H(variant === 'subway' ? 3.6 : variant === 'freight' ? 3.9 : 3.75);
      const body = variant === 'high-speed' ? '#e8ecee' : variant === 'freight' ? '#7a4a34' : paint;
      slab(h * 0.82, body, W * 0.05, 480);
      add(W * 0.9, D * 0.94, h * 0.82, h, variant === 'freight' ? '#5d666e' : METAL);
      if (variant === 'freight') { // container wagons
        const wagons = 3;
        for (let i = 0; i < wagons; i++)
          add(W * 0.92, D / wagons * 0.9, h * 0.3, h * 0.95, ['#b05a3a', '#3f6f8f', '#4d7a4e'][i], 0, -D / 2 + D * (i + 0.5) / wagons);
      } else {
        add(W * 0.92, D * 0.9, h * 0.52, h * 0.78, GLASS_DARK); // window band
        if (variant === 'high-speed') // stepped nose
          for (let i = 0; i < 3; i++)
            add(W * (0.9 - i * 0.18), D * 0.07, 480, h * (0.85 - i * 0.24), body, 0, -D / 2 - D * 0.03 * i);
        add(W * 0.5, D * 0.3, h, h + 320, DARK, 0, D * 0.18); // pantograph base
      }
      for (const ay of [-0.4, -0.28, 0.28, 0.4]) add(W * 0.8, 700, 0, 480, '#23272c', 0, ay * D);
      break;
    }
    case 'boat': {
      const hull = variant === 'cargo-ship' ? '#5d3a34' : variant === 'warship' ? '#6e7a82' : WHITE;
      const freeboard = variant === 'cargo-ship' || variant === 'warship' ? 2600 : 900;
      add(W * 0.72, D, 0, freeboard * 0.55, hull);
      add(W, D * 0.92, freeboard * 0.5, freeboard, hull);
      add(W * 0.62, D * 0.16, freeboard * 0.4, freeboard * 0.9, hull, 0, -D * 0.46); // bow taper
      if (variant === 'sailboat') {
        add(W * 0.55, D * 0.3, freeboard, freeboard + 800, WHITE, 0, D * 0.18);
        add(110, 110, freeboard, H(10), METAL, 0, -D * 0.05); // mast
        for (let i = 0; i < 5; i++) // stepped triangular sail
          add(50, D * 0.34 * (1 - i / 5.5), freeboard + 900 + i * (H(10) - freeboard - 1200) / 5,
            freeboard + 900 + (i + 1) * (H(10) - freeboard - 1200) / 5, '#f2efe6', 0, D * 0.12 - D * 0.17 * i / 5.5);
      } else if (variant === 'cargo-ship') {
        const rows = 4;
        for (let i = 0; i < rows; i++)
          add(W * 0.86, D / rows * 0.82, freeboard, freeboard + 2600, ['#b05a3a', '#3f6f8f', '#4d7a4e', '#a8893a'][i], 0, -D / 2 + D * (i + 0.62) / rows);
        add(W * 0.8, D * 0.1, freeboard, freeboard + 5200, WHITE, 0, D * 0.42); // bridge tower
      } else if (variant === 'warship') {
        add(W * 0.7, D * 0.34, freeboard, freeboard + 1900, '#7d8a92', 0, D * 0.05);
        add(W * 0.5, D * 0.14, freeboard, freeboard + 1100, '#6e7a82', 0, -D * 0.3); // turret
        add(160, D * 0.2, freeboard + 1000, freeboard + 1250, DARK, 0, -D * 0.42);
        add(120, 120, freeboard + 1900, freeboard + 5600, METAL, 0, D * 0.12);
      } else { // rowboat / yacht / fishing
        add(W * 0.66, D * (variant === 'rowboat' ? 0.2 : 0.42), freeboard, freeboard + (variant === 'rowboat' ? 250 : 1500),
          variant === 'fishing' ? '#d8cfc0' : WHITE, 0, D * 0.1);
        if (variant !== 'rowboat') add(W * 0.68, D * 0.36, freeboard + 700, freeboard + 1250, GLASS_DARK, 0, D * 0.08);
      }
      break;
    }

    // ------------------------------------------------------- street furniture
    case 'street_lamp': lampPost(); break;
    case 'traffic_light': {
      const h = H(3.6);
      add(360, 360, 0, 420, DARK, 0, 0, true);
      add(140, 140, 0, h, '#3c4650', 0, 0, true);
      const headX = 0;
      const headY = variant === 'horizontal' ? -1500 : -320;
      if (variant === 'horizontal') add(110, 1700, h - 140, h, '#3c4650', 0, -800);
      const headH = variant === 'pedestrian' ? 700 : 1050;
      add(380, 300, h - headH, h, DARK, headX, headY);
      const lights = variant === 'pedestrian' ? ['#e0483a', '#3fae5a'] : ['#e0483a', '#e8a812', '#3fae5a'];
      lights.forEach((c, i) =>
        add(230, 60, h - 300 - i * (headH / lights.length), h - 90 - i * (headH / lights.length), c, headX, headY - 170));
      break;
    }
    case 'bench': {
      const seat = variant === 'stone' ? CONCRETE : variant === 'metal' ? METAL : WOOD;
      for (const sx of [-0.38, 0.38]) add(140, D * 0.85, 0, 450, DARK, sx * W, 0);
      add(W, D * 0.72, 450, 540, seat, 0, -D * 0.08);
      add(W, 110, 720, 980, seat, 0, D * 0.38);
      add(W, 110, 560, 660, seat, 0, D * 0.38);
      break;
    }
    case 'fence': fenceLike(variant === 'stone' ? 1.1 : 1.5,
      variant === 'wood' ? WOOD : variant === 'stone' ? '#9aa0a6' : METAL, variant === 'stone'); break;
    case 'railing': fenceLike(1.1, variant === 'glass' ? GLASS : variant === 'wood' ? WOOD : METAL, variant === 'glass'); break;
    case 'guardrail': {
      const h = H(0.75);
      const posts = Math.max(2, Math.min(12, Math.round(W / 2000)));
      for (let i = 0; i <= posts; i++) post(-W / 2 + W * i / posts, 0, h, METAL, 130);
      add(W, 70, h - 320, h, variant === 'stone' ? CONCRETE : '#c8ced3', 0, -90);
      break;
    }
    case 'gate': {
      const h = H(2.1);
      for (const sx of [-1, 1]) {
        add(340, 340, 0, h + 250, CONCRETE, sx * (W / 2 - 170), 0);
        add(460, 460, h + 250, h + 420, '#8d9299', sx * (W / 2 - 170), 0);
      }
      const leaf = (cx: number, w: number): void => {
        add(w, 70, 250, h - 150, DARK, cx, 0);
        const bars = Math.max(3, Math.min(14, Math.round(w / 320)));
        for (let i = 0; i <= bars; i++) add(50, 90, 250, h, METAL, cx - w / 2 + w * i / bars, 0);
      };
      if (variant === 'single') leaf(0, W - 700);
      else if (variant === 'sliding') leaf(-W * 0.12, W * 0.72);
      else { leaf(-W * 0.24, W * 0.44); leaf(W * 0.24, W * 0.44); }
      break;
    }
    case 'bus_stop': {
      ground(CONCRETE, 40);
      if (variant !== 'open') {
        for (const sx of [-0.44, 0.44]) post(sx * W, D * 0.32, 2500, METAL, 100);
        add(W, 70, 500, 2250, GLASS, 0, D * 0.36); // back glass
        add(W + 200, D + 300, 2450, 2620, '#2f6f8f', 0, 0);
      }
      add(W * 0.78, 420, 480, 560, WOOD, 0, D * 0.12); // bench
      add(110, 110, 0, 3200, DARK, W * 0.46, -D * 0.3);
      add(620, 70, 2600, 3200, '#2f6fdb', W * 0.46, -D * 0.3);
      break;
    }
    case 'billboard': {
      const h = H(6.5);
      for (const sx of [-0.3, 0.3]) add(260, 260, 0, h - 2400, METAL, sx * W, 0);
      add(W, 180, h - 2600, h, paint);
      add(W * 0.94, 60, h - 2400, h - 200, WHITE, 0, -120);
      add(W * 0.5, 70, h - 1700, h - 900, '#3f6f8f', -W * 0.18, -130);
      break;
    }
    case 'fountain': {
      const round = variant === 'round' || variant === 'classic';
      add(W, D, 0, 620, CONCRETE, 0, 0, round);
      add(W * 0.86, D * 0.86, 420, 600, WATER, 0, 0, round);
      add(420, 420, 0, 1500, CONCRETE, 0, 0, true);
      add(Math.min(W, D) * 0.34, Math.min(W, D) * 0.34, 1350, 1520, CONCRETE, 0, 0, true);
      add(180, 180, 1500, 2300, '#cfe8f2', 0, 0, true); // jet
      break;
    }
    case 'statue': {
      const h = H(4.2);
      const stone = variant === 'metal' ? '#5d6b63' : '#b9bcbe';
      add(W * 0.8, D * 0.8, 0, h * 0.42, CONCRETE);
      add(W * 0.62, D * 0.62, h * 0.42, h * 0.5, '#9aa0a6');
      add(W * 0.34, D * 0.3, h * 0.5, h * 0.86, stone, 0, 0, variant === 'classic'); // figure
      add(W * 0.26, D * 0.26, h * 0.86, h, stone, 0, 0, true); // head
      add(W * 0.72, 160, h * 0.68, h * 0.76, stone, W * 0.14, 0); // raised arm
      break;
    }
    case 'container': {
      const h = H(2.6);
      slab(h, paint, 30);
      const ribs = Math.max(4, Math.min(16, Math.round(D / 700)));
      for (let i = 0; i <= ribs; i++) for (const sx of [-1, 1])
        add(70, 130, 120, h - 120, DARK, sx * (W / 2 - 10), -D / 2 + D * i / ribs);
      add(W * 0.92, 80, 150, h - 150, DARK, 0, D / 2 + 10); // door end
      break;
    }
    case 'tower_crane': {
      const h = H(30);
      const mastY = -D / 2 + 700;
      for (const sx of [-1, 1]) for (const sy of [-1, 1])
        add(180, 180, 0, h, '#d8a41c', sx * 420, mastY + sy * 420);
      const levels = 10;
      for (let i = 0; i <= levels; i++)
        add(1020, 1020, h * i / levels - 90, h * i / levels + 90, '#c2931a', 0, mastY);
      add(1500, 1500, 0, 500, CONCRETE, 0, mastY); // base
      add(700, D * 0.78, h - 500, h, '#d8a41c', 0, mastY + D * 0.34); // jib
      add(700, D * 0.2, h - 500, h, '#c2931a', 0, mastY - D * 0.13); // counter-jib
      add(900, 700, h - 1900, h - 500, CONCRETE, 0, mastY - D * 0.2); // counterweight
      if (variant !== 'horizontal') add(240, 240, h, h + 4200, '#d8a41c', 0, mastY); // apex
      const hookY = mastY + D * 0.62;
      add(60, 60, h * 0.45, h - 500, DARK, 0, hookY); // cable
      add(1500, 1500, h * 0.45 - 1600, h * 0.45, '#b05a3a', 0, hookY); // load
      break;
    }
    case 'scaffolding': {
      const h = H(9);
      const bays = Math.max(2, Math.min(8, Math.round(W / 2000)));
      for (let i = 0; i <= bays; i++) for (const sy of [-1, 1])
        post(-W / 2 + W * i / bays, sy * (D / 2 - 90), h, variant === 'wood' ? WOOD : METAL, 80);
      const lifts = Math.max(2, Math.round(h / 2200));
      for (let i = 1; i <= lifts; i++) {
        const y = h * i / lifts;
        add(W, D * 0.92, y - 90, y, variant === 'wood' ? WOOD : '#c9b18a'); // boards
        add(W, 60, y + 500, y + 590, METAL, 0, -D / 2 + 60); // guard rail
      }
      break;
    }
    case 'bridge': bridgeLike(variant === 'wooden-bridge' ? 3.2 : 7, variant === 'wooden-bridge' ? WOOD : CONCRETE); break;
    case 'overpass': bridgeLike(8, CONCRETE); break;
    case 'tunnel': {
      const h = H(7.5);
      add(W, D, 0, h * 0.72, '#7c828a', 0, D * 0.1, true); // hill mass
      add(W * 0.8, D * 0.8, h * 0.66, h, '#6b9a58', 0, D * 0.14, true);
      add(W * 0.72, 500, 0, h * 0.78, CONCRETE, 0, -D / 2 + 200); // portal face
      add(W * 0.44, 560, 0, h * 0.58, '#14181c', 0, -D / 2 + 180, true); // dark bore
      add(W * 0.44, D * 0.5, 0, 60, ASPHALT, 0, -D * 0.72); // road out
      break;
    }
    case 'lighthouse': {
      const h = H(22);
      const bands = 5;
      for (let i = 0; i < bands; i++) {
        const t = i / bands;
        const size = Math.min(W, D) * (1 - t * 0.42);
        add(size, size, h * 0.86 * t, h * 0.86 * (t + 1 / bands),
          variant === 'modern' ? WHITE : i % 2 ? WHITE : '#c0392b', 0, 0, true);
      }
      add(Math.min(W, D) * 0.66, Math.min(W, D) * 0.66, h * 0.86, h * 0.9, DARK, 0, 0, true); // gallery
      add(Math.min(W, D) * 0.44, Math.min(W, D) * 0.44, h * 0.9, h * 0.97, '#ffe9b0', 0, 0, true); // lamp
      add(Math.min(W, D) * 0.52, Math.min(W, D) * 0.52, h * 0.97, h, DARK, 0, 0, true);
      break;
    }
    case 'windmill': {
      const h = H(variant === 'modern' ? 26 : 13);
      if (variant === 'modern') { // wind turbine
        add(420, 420, 0, h * 0.78, WHITE, 0, 0, true);
        const hub = h * 0.78;
        for (let i = 0; i < 3; i++) {
          const a = i * Math.PI * 2 / 3 + 0.5;
          add(260, 160, hub + Math.sin(a) * h * 0.11 - h * 0.11, hub + Math.sin(a) * h * 0.11 + h * 0.11,
            WHITE, Math.cos(a) * h * 0.11, -320);
        }
        add(560, 900, hub - 280, hub + 280, WHITE, 0, 100, true);
      } else {
        add(W * 0.62, D * 0.62, 0, h * 0.62, '#e3d5c0', 0, 0, true);
        add(W * 0.48, D * 0.48, h * 0.62, h * 0.82, '#7a4a34', 0, 0, true);
        const hub = h * 0.72;
        add(W * 0.72, 130, hub - 200, hub + 200, WOOD, 0, -D * 0.36); // sail cross
        add(320, 130, hub - W * 0.36, hub + W * 0.36, WOOD, 0, -D * 0.36);
        add(W * 0.3, 90, hub - 160, hub + 160, '#efe6d4', -W * 0.2, -D * 0.38);
        add(W * 0.3, 90, hub - 160, hub + 160, '#efe6d4', W * 0.2, -D * 0.38);
      }
      break;
    }
    case 'water_tower': {
      const h = H(18);
      for (const sx of [-1, 1]) for (const sy of [-1, 1])
        add(240, 240, 0, h * 0.72, METAL, sx * W * 0.34, sy * D * 0.34);
      add(W * 0.78, D * 0.78, h * 0.68, h * 0.74, METAL);
      add(W * 0.92, D * 0.92, h * 0.74, h * 0.94, variant === 'modern' ? '#aeb8bf' : '#8a6f5c', 0, 0, true);
      add(W * 0.6, D * 0.6, h * 0.94, h, '#6e5a48', 0, 0, true);
      break;
    }
    case 'chimney': {
      const h = H(30);
      const round = variant !== 'square';
      add(W, D, 0, h * 0.4, '#9a5a4a', 0, 0, round);
      add(W * 0.8, D * 0.8, h * 0.4, h * 0.75, '#a3624f', 0, 0, round);
      add(W * 0.64, D * 0.64, h * 0.75, h, '#9a5a4a', 0, 0, round);
      add(W * 0.68, D * 0.68, h - 700, h, WHITE, 0, 0, round);
      break;
    }
    case 'power_pole': {
      const h = H(10.5);
      add(300, 300, 0, h, variant === 'metal' ? METAL : WOOD_DARK, 0, 0, true);
      add(2400, 160, h - 700, h - 480, WOOD_DARK);
      add(1800, 140, h - 1600, h - 1400, WOOD_DARK);
      for (const sx of [-1050, 0, 1050]) add(220, 220, h - 480, h - 180, '#3c5a6e', sx, 0, true);
      break;
    }
    case 'signpost': case 'road_sign': {
      const h = H(2.9);
      add(110, 110, 0, h, METAL, 0, 0, true);
      if (input.propType === 'signpost') {
        add(1150, 60, h - 420, h - 140, WOOD, 420, 0);
        add(1150, 60, h - 820, h - 540, WOOD, -420, 0);
      } else {
        const round = variant === 'round';
        add(780, 70, h - 900, h - 120, variant === 'square' ? '#2f6fdb' : '#c0392b', 0, 0, round);
        add(620, 80, h - 740, h - 280, WHITE, 0, -10, round);
      }
      break;
    }
    case 'mailbox': {
      add(110, 110, 0, 950, DARK, 0, 0);
      add(W, D, 950, 1500, variant === 'classic' ? '#b03a3a' : '#3c5a6e', 0, 0, variant === 'classic');
      add(70, 300, 1250, 1650, '#c0392b', W / 2 + 60, -D * 0.2);
      break;
    }
    case 'fire_hydrant': {
      const c = variant === 'modern' ? '#d8a41c' : '#c0392b';
      add(340, 340, 0, 720, c, 0, 0, true);
      add(440, 440, 620, 780, c, 0, 0, true);
      add(240, 240, 780, 980, c, 0, 0, true);
      for (const sx of [-1, 1]) add(220, 220, 380, 580, c, sx * 240, 0, true);
      break;
    }
    case 'bollard': {
      const h = H(0.95);
      add(Math.min(W, D) * 0.8, Math.min(W, D) * 0.8, 0, h,
        variant === 'stone' ? CONCRETE : variant === 'plastic' ? '#d8a41c' : DARK, 0, 0, true);
      add(Math.min(W, D) * 0.84, Math.min(W, D) * 0.84, h - 180, h - 60, WHITE, 0, 0, true);
      break;
    }
    case 'traffic_cone': {
      const s = variant === 'large' ? 1.35 : 1;
      add(520 * s, 520 * s, 0, 60, '#d8641e');
      add(420 * s, 420 * s, 60, 340 * s, '#e8731e', 0, 0, true);
      add(300 * s, 300 * s, 320 * s, 500 * s, WHITE, 0, 0, true);
      add(190 * s, 190 * s, 480 * s, 760 * s, '#e8731e', 0, 0, true);
      break;
    }
    case 'charging_station': {
      ground(ASPHALT, 40);
      add(W * 0.5, D * 0.5, 40, 55, WHITE); // bay marking block
      const posts = variant === 'double' ? 2 : 1;
      for (let i = 0; i < posts; i++) {
        const x = posts === 1 ? 0 : (i === 0 ? -W * 0.22 : W * 0.22);
        add(480, 320, 0, 1450, '#e8ecee', x, D * 0.34);
        add(360, 60, 850, 1250, '#2f8a6e', x, D * 0.34 - 180);
      }
      break;
    }
    case 'swing': {
      const h = H(2.6);
      add(W, 110, h - 110, h, METAL);
      for (const sx of [-1, 1]) for (const sy of [-1, 1])
        add(90, 90, 0, h, METAL, sx * (W / 2 - 120), sy * D * 0.32);
      const seats = variant === 'double' ? 2 : 1;
      for (let i = 0; i < seats; i++) {
        const x = seats === 1 ? 0 : (i === 0 ? -W * 0.24 : W * 0.24);
        for (const sx of [-1, 1]) add(40, 40, 620, h - 110, DARK, x + sx * 260, 0);
        add(620, 240, 540, 620, '#b03a3a', x, 0);
      }
      break;
    }
    case 'slide': {
      const h = H(2.4);
      steps(h, METAL, 6, W * 0.7);
      add(W * 0.8, D * 0.24, h, h + 90, '#2f6fdb', 0, D * 0.36);
      for (let i = 0; i < 6; i++) // chute descending towards -Y
        add(W * 0.62, D * 0.13, h * (1 - i / 6) - 160, h * (1 - i / 6), '#e8a812', 0, D * 0.22 - i * D * 0.125);
      break;
    }

    // ------------------------------------------------------------ ground plane
    case 'crosswalk':
      stripedGround(ASPHALT, WHITE, Math.max(3, Math.min(9, Math.round(W / 900))), true, 45); break;
    case 'intersection': {
      ground(ASPHALT, 35);
      const stripes = 5;
      for (let i = 0; i < stripes; i++) { // zebra arms on all four sides
        const t = -0.3 + i * 0.15;
        add(W * 0.09, D * 0.16, 35, 50, WHITE, t * W, -D * 0.4);
        add(W * 0.09, D * 0.16, 35, 50, WHITE, t * W, D * 0.4);
        add(W * 0.16, D * 0.09, 35, 50, WHITE, -W * 0.4, t * D);
        add(W * 0.16, D * 0.09, 35, 50, WHITE, W * 0.4, t * D);
      }
      add(W, 90, 35, 48, '#e8c83c', 0, 0); // centre lines
      add(90, D, 35, 48, '#e8c83c', 0, 0);
      if (variant === 'one-way') add(W * 0.16, D * 0.3, 48, 62, WHITE, 0, D * 0.18);
      break;
    }
    case 'lawn': ground('#5d9a4e', 35, 0, variant === 'round');
      add(W * 0.7, D * 0.7, 35, 48, '#6bab58', 0, 0, variant === 'round'); break;
    case 'flower_bed': {
      ground('#5d4630', 90, 0, variant !== 'rectangular');
      const rows = 3;
      for (let i = 0; i < rows; i++)
        add(W * 0.86, D * 0.16, 90, 340, ['#c65a7a', '#e8a812', '#8a5aa8'][i], 0, -D / 2 + D * (i + 0.5) / rows);
      break;
    }
    case 'plaza': {
      ground('#c9c2b4', 40, 0, variant === 'round');
      const lines = Math.max(2, Math.min(8, Math.round(W / 2400)));
      for (let i = 1; i < lines; i++) {
        add(70, D * 0.96, 40, 52, '#a89f8d', -W / 2 + W * i / lines, 0);
        add(W * 0.96, 70, 40, 52, '#a89f8d', 0, -D / 2 + D * i / lines);
      }
      add(Math.min(W, D) * 0.3, Math.min(W, D) * 0.3, 40, 60, '#b3a98f', 0, 0, true);
      break;
    }
    case 'parking_space': {
      ground(ASPHALT, 35);
      add(90, D * 0.94, 35, 50, WHITE, -W / 2 + 60, 0);
      add(90, D * 0.94, 35, 50, WHITE, W / 2 - 60, 0);
      add(W * 0.9, 90, 35, 50, WHITE, 0, D / 2 - 60);
      if (variant === 'double') add(90, D * 0.94, 35, 50, WHITE, 0, 0);
      break;
    }
    case 'parking_lot': {
      ground(ASPHALT, 35);
      const stalls = Math.max(3, Math.min(14, Math.round(W / 2600)));
      for (let i = 0; i <= stalls; i++) {
        add(80, D * 0.3, 35, 50, WHITE, -W / 2 + W * i / stalls, -D * 0.33);
        add(80, D * 0.3, 35, 50, WHITE, -W / 2 + W * i / stalls, D * 0.33);
      }
      add(W, 90, 35, 48, '#e8c83c', 0, 0);
      if (variant === 'covered') {
        cornerPosts(3400, METAL, 200, Math.min(W, D) * 0.12);
        add(W, D, 3400, 3620, '#8d99a3');
      }
      break;
    }
    case 'river': case 'lake': {
      const round = input.propType === 'lake';
      ground('#7a9a5e', 30, 0, round); // banks
      add(W * 0.92, D * (round ? 0.92 : 0.78), 30, 55, WATER, 0, 0, round);
      add(W * 0.6, D * 0.3, 55, 68, '#6fb0d4', -W * 0.1, D * 0.08, round);
      break;
    }
    case 'farmland': case 'vineyard': {
      ground(input.propType === 'vineyard' ? '#8a7a52' : '#6e5136', 35);
      const rows = Math.max(3, Math.min(12, Math.round(D / 1400)));
      for (let i = 0; i < rows; i++) {
        const y = -D / 2 + D * (i + 0.5) / rows;
        add(W * 0.96, D / rows * 0.52, 35, input.propType === 'vineyard' ? 1500 : 420,
          i % 2 ? '#5d8a3e' : '#6f9e4a', 0, y);
        if (input.propType === 'vineyard')
          for (const px of [-0.44, 0, 0.44]) post(px * W, y, 1750, WOOD_DARK, 90);
      }
      break;
    }
    case 'beach': {
      ground('#e8d9ae', 40);
      add(W, D * 0.3, 40, 58, WATER, 0, D * 0.35);
      add(W, D * 0.1, 40, 66, WHITE, 0, D * 0.18); // foam line
      if (variant === 'covered') for (const px of [-0.28, 0.05, 0.34]) { // parasols
        add(70, 70, 0, 2300, WOOD_DARK, px * W, -D * 0.22);
        add(2100, 2100, 2150, 2380, px < 0 ? '#c65a4a' : '#3f8a9e', px * W, -D * 0.22, true);
      }
      break;
    }
    case 'island': {
      add(W, D, 0, 320, '#e8d9ae', 0, 0, true);
      add(W * 0.74, D * 0.74, 300, 900, '#6bab58', 0, 0, true);
      add(260, 260, 800, 3600, '#8a6f4d', W * 0.12, 0, true);
      for (let i = 0; i < 6; i++)
        add(Math.min(W, D) * 0.42, 200, 3450, 3650, LEAF, W * 0.12, 0, false, i * Math.PI / 3);
      break;
    }
    case 'swimming_pool': {
      const round = variant !== 'rectangular';
      ground('#d8dde0', 60, 0, round);
      add(W * 0.88, D * 0.88, 40, 90, '#3fa8c9', 0, 0, round);
      if (!round) for (let i = 1; i < 5; i++)
        add(W * 0.84, 70, 90, 104, '#2f7a99', 0, -D / 2 + D * i / 5);
      add(700, 500, 60, 520, WHITE, -W * 0.4, 0); // diving block
      break;
    }
    case 'basketball_court': case 'football_field': {
      const court = input.propType === 'basketball_court';
      ground(court ? '#b8734a' : '#4d8a44', 40);
      add(W * 0.94, 90, 40, 54, WHITE, 0, 0);
      add(Math.min(W, D) * 0.34, Math.min(W, D) * 0.34, 40, 54, court ? '#a5653f' : '#47803e', 0, 0, true);
      for (const sx of [-1, 1]) {
        if (court) {
          add(160, 160, 0, 3900, METAL, sx * W * 0.46, 0);
          add(90, 1800, 3050, 3950, WHITE, sx * W * 0.42, 0);
          add(450, 450, 2950, 3050, '#e8731e', sx * W * 0.38, 0, true);
        } else {
          for (const sy of [-1, 1]) add(140, 140, 0, 2440, WHITE, sx * W * 0.46, sy * D * 0.11);
          add(140, D * 0.24, 2300, 2440, WHITE, sx * W * 0.46, 0);
        }
      }
      if (variant === 'covered') {
        cornerPosts(7000, METAL, 260, Math.min(W, D) * 0.08);
        add(W + 300, D + 300, 7000, 7350, '#8d99a3');
      }
      break;
    }
    case 'playground': {
      ground('#c96a4a', 40);
      add(W * 0.3, D * 0.3, 40, 1300, '#2f6fdb', -W * 0.24, -D * 0.18); // climbing block
      add(W * 0.22, D * 0.22, 40, 850, '#e8a812', W * 0.2, D * 0.16);
      add(Math.min(W, D) * 0.3, Math.min(W, D) * 0.3, 40, 700, '#3fae5a', W * 0.26, -D * 0.24, true);
      if (variant === 'covered') {
        cornerPosts(4200, METAL, 200, Math.min(W, D) * 0.1);
        add(W, D, 4200, 4450, '#7a9ab0');
      }
      break;
    }
    case 'railway': {
      ground('#6e6257', 60);
      const sleepers = Math.max(4, Math.min(24, Math.round(W / 900)));
      for (let i = 0; i < sleepers; i++)
        add(260, D * 0.72, 60, 150, WOOD_DARK, -W / 2 + W * (i + 0.5) / sleepers, 0);
      for (const sy of [-1, 1]) add(W, 90, 150, 270, '#c8ced3', 0, sy * D * 0.24);
      break;
    }
    case 'platform': {
      slab(920, CONCRETE, 0);
      add(W, 380, 920, 960, '#e8c83c', 0, -D / 2 + 260); // safety line
      add(W * 0.9, 90, 920, 975, WHITE, 0, -D / 2 + 620);
      break;
    }
    case 'dock': {
      const planks = Math.max(4, Math.min(20, Math.round(D / 1100)));
      for (let i = 0; i < planks; i++)
        add(W, D / planks * 0.88, 620, 780, i % 2 ? WOOD : '#a87c50', 0, -D / 2 + D * (i + 0.5) / planks);
      for (const sx of [-1, 1]) for (let i = 0; i < 4; i++)
        add(240, 240, -500, 900, WOOD_DARK, sx * (W / 2 - 160), -D / 2 + D * (i + 0.5) / 4, true);
      break;
    }
    case 'cemetery': {
      ground('#5d8a4e', 40);
      add(W * 0.12, D, 40, 58, '#c9c2b4');
      const rows = 3;
      const cols = Math.max(3, Math.min(10, Math.round(W / 2200)));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = -W / 2 + W * (c + 0.5) / cols;
        if (Math.abs(x) < W * 0.1) continue;
        add(620, 140, 40, 950, '#c4c8ca', x, -D / 2 + D * (r + 0.5) / rows);
      }
      break;
    }
    case 'manhole':
      ground(DARK, 45, 0, variant !== 'square');
      add(W * 0.7, D * 0.7, 45, 58, '#4a5058', 0, 0, variant !== 'square'); break;
    case 'speed_bump': {
      const h = variant === 'large' ? 160 : 110;
      add(W, D, 0, h * 0.55, '#3c4147');
      add(W, D * 0.55, h * 0.5, h, '#e8c83c');
      break;
    }
    case 'staircase_outdoor': steps(H(3.4), CONCRETE, 12);
      for (const sx of [-1, 1]) add(90, D, 900, 1020, METAL, sx * (W / 2 - 90), 0); break;
    case 'ramp': {
      const h = H(1.6);
      steps(h, CONCRETE, 10);
      for (const sx of [-1, 1]) {
        add(90, D, 850, 970, METAL, sx * (W / 2 - 90), 0);
        add(70, 70, 0, 850, METAL, sx * (W / 2 - 90), -D * 0.4);
        add(70, 70, 0, 850, METAL, sx * (W / 2 - 90), D * 0.4);
      }
      break;
    }
    case 'escalator': {
      const h = H(4.2);
      steps(h, '#6e7a82', 14, W * 0.62);
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 7; i++) // stepped glass balustrade + handrail
          add(70, D / 7, h * (i + 0.5) / 7, h * (i + 0.5) / 7 + 950, GLASS, sx * W * 0.38, -D / 2 + D * (i + 0.5) / 7);
      }
      break;
    }

    // ----------------------------------------------------------------- indoor
    case 'fridge': {
      const h = H(1.9);
      slab(h, variant === 'built-in' ? paint : '#c3cbd1', 20);
      if (variant === 'double') add(50, 60, 150, h - 150, DARK, 0, -D / 2 - 10);
      else add(W * 0.9, 50, h * 0.68, h * 0.68 + 45, DARK, 0, -D / 2 - 10);
      add(45, 90, h * 0.45, h * 0.72, METAL, W * 0.36, -D / 2 - 45);
      break;
    }
    case 'piano': {
      const h = H(1.05);
      add(W * 0.96, D * 0.62, h - 330, h, '#1c1f24', 0, D * 0.16); // body
      add(W * 0.7, D * 0.34, h - 330, h, '#1c1f24', -W * 0.12, -D * 0.28); // curved cheek
      add(W * 0.9, D * 0.55, h + 420, h + 500, '#262a30', W * 0.04, D * 0.14); // raised lid
      add(60, 60, h, h + 430, WOOD_DARK, W * 0.36, D * 0.3);
      add(W * 0.82, 320, h - 210, h - 130, WHITE, 0, -D / 2 + 170); // keys
      for (const [lx, ly] of [[-0.42, -0.36], [0.42, -0.36], [0.3, 0.42]] as const)
        add(130, 130, 0, h - 330, '#1c1f24', lx * W, ly * D);
      break;
    }
    case 'upright_piano': {
      const h = H(1.32);
      slab(h, variant === 'modern' ? '#2c3138' : '#4a3423', 20);
      add(W * 0.84, 300, 680, 760, WHITE, 0, -D / 2 - 130);
      add(W * 0.7, 60, 900, h - 160, variant === 'modern' ? DARK : '#5d4230', 0, -D / 2 - 15);
      break;
    }
    case 'bunk_bed': {
      const h = H(1.75);
      cornerPosts(h, WOOD_DARK, 90, 90);
      for (const level of [380, 1280]) {
        add(W, D, level, level + 160, WOOD);
        add(W * 0.92, D * 0.94, level + 160, level + 330, '#dfe6ec');
        add(W * 0.8, D * 0.2, level + 330, level + 450, WHITE, 0, D * 0.36);
      }
      add(70, D * 0.8, 1580, 1660, WOOD_DARK, -W / 2 + 60, 0); // guard rail
      for (let i = 0; i < 4; i++) add(W * 0.5, 60, 300 + i * 360, 380 + i * 360, WOOD_DARK, 0, -D / 2 - 40); // ladder
      break;
    }
    case 'crib': {
      const h = H(1.05);
      cornerPosts(h, variant === 'modern' ? WHITE : WOOD, 80, 80);
      add(W * 0.92, D * 0.94, 420, 600, '#eef3f6');
      const slats = Math.max(5, Math.min(16, Math.round(D / 160)));
      for (let i = 0; i <= slats; i++) for (const sx of [-1, 1])
        add(45, 45, 300, h - 90, variant === 'modern' ? WHITE : WOOD, sx * (W / 2 - 60), -D / 2 + D * i / slats);
      add(W, 80, h - 90, h, variant === 'modern' ? WHITE : WOOD, 0, -D / 2 + 60);
      add(W, 80, h - 90, h, variant === 'modern' ? WHITE : WOOD, 0, D / 2 - 60);
      break;
    }
    case 'sofa_bed': {
      slab(430, paint, 30);
      add(W, D * 0.24, 430, 880, paint, 0, D * 0.36);
      for (const sx of [-1, 1]) add(W * 0.12, D * 0.9, 430, 700, paint, sx * (W / 2 - W * 0.06), 0);
      add(W * 0.78, D * 0.55, 430, 540, '#e6ebef', 0, -D * 0.12); // folded mattress
      break;
    }
    case 'hospital_bed': case 'exam_table': {
      const h = input.propType === 'hospital_bed' ? 0.85 : 0.78;
      add(W * 0.7, D * 0.8, 120, 420, METAL);
      add(W, D, h * 1000 - 180, h * 1000, '#dfe9ee');
      add(W * 0.9, D * 0.3, h * 1000, h * 1000 + 260, '#cfe0e8', 0, D * 0.34); // raised head
      if (input.propType === 'hospital_bed') {
        for (const sx of [-1, 1]) add(60, D * 0.55, h * 1000, h * 1000 + 320, METAL, sx * (W / 2 - 40), -D * 0.1);
        add(50, 50, 0, 2050, METAL, W * 0.44, D * 0.44); // IV pole
        add(240, 90, 1650, 1980, '#cfe8f2', W * 0.44, D * 0.44);
      }
      break;
    }
    case 'wheelchair': {
      add(W * 0.72, D * 0.42, 470, 560, '#33414e', 0, D * 0.05);
      add(W * 0.72, 110, 560, 1020, '#33414e', 0, D * 0.3);
      for (const sx of [-1, 1]) {
        add(60, 610, 0, 610, DARK, sx * (W / 2 - 50), D * 0.18); // big wheels
        add(60, 190, 0, 190, DARK, sx * (W / 2 - 90), -D * 0.4);
        add(90, D * 0.4, 660, 730, METAL, sx * (W / 2 - 80), D * 0.02); // armrests
      }
      add(W * 0.6, 260, 90, 160, METAL, 0, -D * 0.44); // footrest
      break;
    }
    case 'office_chair': case 'barber_chair': {
      const seat = variant === 'leather' ? '#5d4230' : paint;
      add(W * 0.8, D * 0.78, 460, 560, seat);
      add(W * 0.76, 120, 560, input.propType === 'barber_chair' ? 1250 : 1120, seat, 0, D * 0.36);
      add(90, 90, 120, 460, METAL);
      add(W * 0.86, D * 0.86, 40, 120, DARK, 0, 0, input.propType === 'barber_chair');
      for (const sx of [-1, 1]) add(90, D * 0.55, 660, 730, DARK, sx * (W / 2 - 70), 0);
      if (input.propType === 'barber_chair') add(W * 0.6, 300, 180, 260, METAL, 0, -D * 0.55);
      break;
    }
    case 'dining_chair': case 'island_stool': {
      const h = input.propType === 'island_stool' ? 760 : 470;
      const c = variant === 'metal' ? METAL : variant === 'plastic' ? '#d8dde0' : WOOD;
      add(W * 0.92, D * 0.9, h - 60, h, c);
      for (const sx of [-1, 1]) for (const sy of [-1, 1])
        add(55, 55, 0, h - 60, c, sx * (W / 2 - 70), sy * (D / 2 - 70));
      if (input.propType === 'dining_chair') {
        add(W * 0.92, 70, h + 300, h + 430, c, 0, D / 2 - 60);
        add(W * 0.92, 60, h + 60, h + 160, c, 0, D / 2 - 60);
      }
      break;
    }
    case 'kitchen_table': case 'classroom_desk': case 'workbench': case 'altar': {
      const h = input.propType === 'altar' ? 1020 : input.propType === 'workbench' ? 900 : 750;
      add(W, D, h - 60, h, input.propType === 'altar' ? WHITE : WOOD);
      for (const sx of [-1, 1]) for (const sy of [-1, 1])
        add(80, 80, 0, h - 60, input.propType === 'workbench' ? METAL : WOOD_DARK, sx * (W / 2 - 90), sy * (D / 2 - 90));
      if (input.propType === 'classroom_desk') add(W * 0.8, D * 0.7, h - 260, h - 70, METAL);
      if (input.propType === 'workbench') add(340, 300, h, h + 220, '#3f6f8f', -W * 0.36, 0); // vice
      if (input.propType === 'altar') add(W * 0.5, D * 0.6, h, h + 130, '#e8dcc0');
      break;
    }
    case 'counter': case 'reception_desk': {
      const h = input.propType === 'reception_desk' ? 1120 : 960;
      slab(h - 60, paint, 20);
      add(W + 80, D + 80, h - 60, h, WOOD_DARK);
      add(W * 0.9, 50, 180, h - 220, variant === 'curved' ? GLASS : DARK, 0, -D / 2 - 15);
      break;
    }
    case 'pool_table': case 'ping_pong_table': {
      const pool = input.propType === 'pool_table';
      const h = pool ? 850 : 760;
      add(W, D, h - 90, h, pool ? '#2e6b46' : '#2f5a8a');
      if (pool) {
        for (const sx of [-1, 0, 1]) for (const sy of [-1, 1])
          add(170, 170, h - 40, h + 30, DARK, sx * W * 0.46, sy * (D / 2 - 90), true);
        add(W, 130, h, h + 70, WOOD_DARK, 0, -D / 2 + 65);
        add(W, 130, h, h + 70, WOOD_DARK, 0, D / 2 - 65);
      } else {
        add(60, D, h, h + 25, WHITE);
        add(50, D, h, h + 160, '#3c4650'); // net
      }
      for (const sx of [-1, 1]) for (const sy of [-1, 1])
        add(130, 130, 0, h - 90, pool ? WOOD_DARK : METAL, sx * (W / 2 - 180), sy * (D / 2 - 180));
      break;
    }
    case 'treadmill': {
      add(W * 0.82, D, 90, 240, DARK);
      add(W * 0.6, D * 0.8, 240, 290, '#4a5058', 0, D * 0.05);
      for (const sx of [-1, 1]) add(80, 80, 240, 1280, METAL, sx * (W / 2 - 80), -D * 0.42);
      add(W, 240, 1220, 1420, '#2c3138', 0, -D * 0.42);
      add(W * 0.5, 60, 1280, 1380, '#3fa8c9', 0, -D * 0.42 - 130);
      break;
    }
    case 'dresser': case 'shoe_cabinet': case 'filing_cabinet': case 'tool_cabinet':
    case 'bookshelf_tall': case 'display_cabinet': {
      const heights: Record<string, number> = {
        dresser: 0.95, shoe_cabinet: 1.1, filing_cabinet: 1.32,
        tool_cabinet: 1.05, bookshelf_tall: 2.1, display_cabinet: 1.9,
      };
      const h = H(heights[input.propType]);
      slab(h, paint, 15);
      const shelves = Math.max(2, Math.round(h / 420));
      for (let i = 1; i < shelves; i++)
        add(W * 0.9, 45, h * i / shelves, h * i / shelves + 40, DARK, 0, -D / 2 - 8);
      if (input.propType === 'display_cabinet' || input.propType === 'bookshelf_tall')
        add(W * 0.88, 40, 200, h - 200, input.propType === 'display_cabinet' ? GLASS : '#c9a86a', 0, -D / 2 - 20);
      break;
    }
    case 'shelf_rack': {
      const h = H(2.0);
      cornerPosts(h, METAL, 80, 80);
      const levels = 5;
      for (let i = 0; i < levels; i++)
        add(W, D, h * i / (levels - 1) - 35, h * i / (levels - 1) + 35, i % 2 ? '#c9b18a' : METAL);
      break;
    }
    case 'washing_machine': case 'dryer': case 'dishwasher': case 'oven': {
      const h = H(0.86);
      slab(h, '#d8dde0', 15);
      if (input.propType === 'oven') {
        add(W * 0.82, 50, 180, h - 190, DARK, 0, -D / 2 - 10);
        add(W * 0.82, 60, h - 130, h - 70, METAL, 0, -D / 2 - 30);
      } else {
        add(W * 0.62, 60, 190, h - 190, GLASS_DARK, 0, -D / 2 - 12, true); // porthole
        add(W * 0.85, 45, h - 150, h - 60, DARK, 0, -D / 2 - 8);
      }
      break;
    }
    case 'microwave': cabinet(0.34, '#3c4650', DARK);
      add(W * 0.62, 50, 60, 270, GLASS_DARK, -W * 0.12, -D / 2 - 25); break;
    case 'printer': cabinet(0.52, '#d8dde0', DARK);
      add(W * 0.7, D * 0.6, H(0.52), H(0.52) + 40, WHITE); break;
    case 'vending_machine': case 'atm': {
      const h = H(input.propType === 'atm' ? 1.6 : 1.92);
      slab(h, input.propType === 'atm' ? '#3c5a6e' : paint, 15);
      if (input.propType === 'atm') {
        add(W * 0.62, 55, h * 0.52, h * 0.86, '#9fd4e8', -W * 0.08, -D / 2 - 15);
        add(W * 0.5, 60, h * 0.3, h * 0.4, DARK, -W * 0.08, -D / 2 - 18);
      } else {
        add(W * 0.66, 55, 320, h - 260, GLASS, -W * 0.12, -D / 2 - 15);
        for (let i = 0; i < 4; i++)
          add(W * 0.6, 65, 480 + i * (h - 900) / 4, 620 + i * (h - 900) / 4,
            ['#c65a4a', '#e8a812', '#3fae5a', '#3f8ac9'][i], -W * 0.12, -D / 2 - 20);
        add(W * 0.2, 60, 900, 1400, DARK, W * 0.36, -D / 2 - 15);
      }
      break;
    }
    case 'safe': {
      const h = H(0.72);
      slab(h, '#3c4650', 10);
      add(W * 0.8, 55, 90, h - 90, '#2c343c', 0, -D / 2 - 12);
      add(190, 80, h * 0.42, h * 0.42 + 190, METAL, W * 0.18, -D / 2 - 45, true);
      break;
    }
    case 'aquarium': {
      add(W, D, 0, 680, WOOD_DARK);
      add(W * 0.96, D * 0.92, 680, 1420, '#9fd0e0');
      add(W * 0.9, D * 0.84, 760, 1360, WATER);
      add(W, D, 1420, 1500, DARK);
      break;
    }
    case 'whiteboard': case 'blackboard': case 'projector_screen': {
      const face = input.propType === 'blackboard' ? '#2e4a3e' : WHITE;
      const bottom = variant === 'stand' ? 780 : 980;
      const top = bottom + (input.propType === 'projector_screen' ? 1350 : 1180);
      add(W, Math.max(D, 70), bottom, top, face);
      add(W + 60, Math.max(D, 90), top, top + 70, METAL);
      add(W + 60, Math.max(D, 90), bottom - 70, bottom, METAL);
      if (variant === 'stand') for (const sx of [-1, 1]) {
        add(80, 80, 0, bottom, METAL, sx * (W / 2 - 160), 0);
        add(90, 640, 0, 80, METAL, sx * (W / 2 - 160), 0);
      }
      break;
    }
    case 'mirror': case 'painting': case 'wall_clock': case 'air_conditioner': {
      if (input.propType === 'mirror') {
        add(W, Math.max(D, 60), 240, 1960, '#cfe0e8', 0, 0, variant === 'round');
        add(W + 70, 50, 190, 2020, WOOD_DARK, 0, Math.max(D, 60) / 2);
      } else if (input.propType === 'painting') {
        add(W, Math.max(D, 60), 1250, 1250 + W * 0.66, '#7a9ab0');
        add(W * 0.8, 40, 1330, 1250 + W * 0.58, '#c9b18a', 0, -Math.max(D, 60) / 2 - 15);
      } else if (input.propType === 'wall_clock') {
        add(W, Math.max(D, 70), 1850, 1850 + W, WHITE, 0, 0, true);
        add(50, 40, 1850 + W * 0.5, 1850 + W * 0.86, DARK, 0, -Math.max(D, 70) / 2 - 15);
      } else {
        add(W, Math.max(D, 230), 2180, 2480, WHITE);
        add(W * 0.92, 40, 2240, 2330, DARK, 0, -Math.max(D, 230) / 2 - 12);
      }
      break;
    }
    case 'curtain': case 'room_divider': {
      const h = H(2.45);
      if (input.propType === 'curtain') {
        const folds = Math.max(4, Math.min(14, Math.round(W / 260)));
        for (let i = 0; i < folds; i++)
          add(W / folds * 0.8, Math.max(D, 90), 0, h - 90, i % 2 ? paint : '#8a7a9e',
            -W / 2 + W * (i + 0.5) / folds, (i % 2 ? 45 : -45));
        add(W + 160, 60, h - 90, h, METAL);
      } else {
        const panels = 3;
        for (let i = 0; i < panels; i++)
          add(W / panels, 55, 60, h - 160, i % 2 ? '#d8cfc0' : paint,
            -W / 2 + W * (i + 0.5) / panels, (i % 2 ? 90 : -90), false, (i % 2 ? 0.32 : -0.32));
      }
      break;
    }
    case 'floor_lamp': case 'table_lamp': {
      const table = input.propType === 'table_lamp';
      const h = table ? 620 : H(1.65);
      const base = table ? 430 : 0;
      add(340, 340, base, base + 50, DARK, 0, 0, true);
      add(55, 55, base, base + h - 320, METAL, 0, 0, true);
      add(Math.min(W, D) * 0.95, Math.min(W, D) * 0.95, base + h - 360, base + h,
        variant === 'vintage' ? '#e8d9ae' : '#f2e8d5', 0, 0, true);
      break;
    }
    case 'ceiling_fan': case 'chandelier': {
      if (input.propType === 'ceiling_fan') {
        add(70, 70, 2420, 2750, DARK, 0, 0, true);
        add(340, 340, 2280, 2440, METAL, 0, 0, true);
        for (let i = 0; i < 4; i++)
          add(W * 0.94, 190, 2330, 2370, WOOD, 0, 0, false, i * Math.PI / 4 + (i % 2) * Math.PI / 2);
      } else {
        add(45, 45, 2320, 2750, DARK, 0, 0, true);
        add(W * 0.8, D * 0.8, 2050, 2160, '#c9a84a', 0, 0, true);
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          add(130, 130, 2160, 2340, '#ffe9b0', Math.cos(a) * W * 0.36, Math.sin(a) * D * 0.36, true);
        }
      }
      break;
    }
    case 'coat_rack': case 'cat_tree': {
      if (input.propType === 'coat_rack') {
        add(420, 420, 0, 60, WOOD_DARK, 0, 0, true);
        add(80, 80, 0, 1820, WOOD_DARK, 0, 0, true);
        for (let i = 0; i < 4; i++)
          add(430, 60, 1640, 1710, WOOD_DARK, 0, 0, false, i * Math.PI / 4);
      } else {
        add(W, D, 0, 90, '#b8a894');
        add(150, 150, 0, 1450, '#9a8a76', -W * 0.2, 0, true);
        add(W * 0.72, D * 0.72, 720, 810, '#c9bda8', -W * 0.08, 0);
        add(W * 0.6, D * 0.6, 1380, 1480, '#c9bda8', -W * 0.2, 0, true);
        add(W * 0.5, D * 0.5, 300, 720, '#a89880', W * 0.22, D * 0.14); // hide box
      }
      break;
    }
    case 'lectern': {
      add(W * 0.55, D * 0.55, 0, 1080, WOOD_DARK);
      add(W, D, 1080, 1160, WOOD, 0, -40);
      add(W, 70, 1160, 1240, WOOD_DARK, 0, D / 2 - 60);
      add(W * 0.7, D * 0.7, 0, 70, WOOD_DARK);
      break;
    }
    case 'turnstile': {
      for (const sx of [-1, 1]) add(W * 0.24, D * 0.9, 0, 980, METAL, sx * (W / 2 - W * 0.12), 0);
      for (let i = 0; i < 3; i++)
        add(W * 0.52, 55, 880, 945, DARK, 0, 0, false, i * Math.PI * 2 / 3);
      add(90, 90, 0, 1020, DARK);
      break;
    }
    case 'bathtub_freestanding': {
      add(W, D, 90, 620, WHITE, 0, 0, variant !== 'rectangular');
      add(W * 0.84, D * 0.78, 480, 600, '#cfe4ec', 0, 0, variant !== 'rectangular');
      add(70, 70, 620, 1080, METAL, W * 0.42, 0, true);
      break;
    }
    case 'shower_cubicle': {
      add(W, D, 0, 110, WHITE, 0, 0, variant === 'round');
      add(W, 45, 110, 2050, GLASS, 0, -D / 2 + 30);
      add(45, D, 110, 2050, GLASS, -W / 2 + 30, 0);
      add(60, 60, 110, 2120, METAL, W * 0.36, D * 0.36);
      add(300, 300, 2050, 2130, METAL, W * 0.36, D * 0.36, true);
      break;
    }
    case 'bidet': {
      add(W * 0.86, D * 0.92, 0, 400, WHITE, 0, 0, true);
      add(W * 0.66, D * 0.7, 330, 420, '#dfe9ee', 0, -D * 0.05, true);
      add(60, 60, 400, 620, METAL, 0, D * 0.36, true);
      break;
    }
    case 'towel_rail': {
      for (const y of [820, 1180]) add(W, 55, y, y + 55, METAL, 0, 0);
      add(W * 0.62, 70, 420, 1240, '#7fb3c9', -W * 0.1, -40); // hanging towel
      break;
    }
    case 'water_heater': {
      const h = H(1.5);
      add(Math.min(W, D), Math.min(W, D), 0, h, '#d8dde0', 0, 0, true);
      add(Math.min(W, D) * 1.02, Math.min(W, D) * 1.02, h * 0.55, h * 0.55 + 60, METAL, 0, 0, true);
      break;
    }
    case 'fireplace': {
      const h = H(1.45);
      const body = variant === 'stone' ? '#9a9186' : variant === 'modern' ? '#3c4147' : '#cbb49c';
      slab(h, body, 10);
      add(W * 0.52, 90, 140, h * 0.62, '#1c1410', 0, -D / 2 - 20);
      add(W * 0.34, 100, 160, h * 0.42, '#e07b2a', 0, -D / 2 - 30);
      add(W + 160, D + 160, h, h + 90, WOOD_DARK); // mantel shelf
      add(W * 0.4, D * 0.7, h + 90, h + 700, body, 0, D * 0.1); // chimney breast
      break;
    }
    case 'planter': {
      add(W, D, 0, 480, '#a3624f', 0, 0, variant === 'round');
      add(W * 0.88, D * 0.88, 430, 900, LEAF, 0, 0, variant === 'round');
      add(W * 0.6, D * 0.6, 830, 1180, LEAF_DARK, 0, 0, true);
      break;
    }
    case 'trash_bin': {
      const h = H(0.72);
      add(Math.min(W, D) * 0.92, Math.min(W, D) * 0.92, 0, h - 70,
        variant === 'wood' ? WOOD : variant === 'plastic' ? '#4d7a8a' : METAL, 0, 0, true);
      add(Math.min(W, D), Math.min(W, D), h - 70, h, DARK, 0, 0, true);
      break;
    }
    case 'rug': {
      ground(paint, 22, 0, variant === 'round');
      add(W * 0.86, D * 0.86, 22, 34, '#e8dcc8', 0, 0, variant === 'round');
      add(W * 0.62, D * 0.62, 34, 44, paint, 0, 0, variant === 'round');
      break;
    }
    case 'picnic_table': {
      add(W * 0.62, D * 0.52, 720, 790, WOOD);
      for (const sy of [-1, 1]) add(W * 0.9, D * 0.2, 430, 500, WOOD, 0, sy * D * 0.38);
      for (const sx of [-1, 1]) add(110, D * 0.92, 0, 720, WOOD_DARK, sx * W * 0.34, 0);
      break;
    }
    default:
      return null;
  }
  return boxes.length > 0 ? boxes : null;
}
