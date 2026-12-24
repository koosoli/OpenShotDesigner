/**
 * Procedural smooth mannequin for judging light on people. Local millimetre frame:
 * +x is the way the actor faces, +y their right, z up from the floor.
 */
type Vec3 = [number, number, number];

export type PersonDetail = 'low' | 'medium' | 'high';
export interface MannequinPart { color: string; positions: Vec3[]; normals: Vec3[]; triangles: number[] }
export interface MannequinOptions { heightMm: number; seated: boolean; color: string; detail: PersonDetail; hair?: boolean }

const SKIN = '#d9a583';
const HAIR = '#3b2a21';
const TROUSERS = '#3d4a5f';
const SHOES = '#23262e';
const EYES = '#4a362c';
const LIPS = '#b97b6c';
type Role = 'shirt' | 'skin' | 'hair' | 'trousers' | 'shoes' | 'eyes' | 'lips';

/** Head and face rows, head columns, body columns, steps between limb control points. */
const RESOLUTION = {
  low: { rows: 16, cols: 20, round: 8, steps: 2 },
  medium: { rows: 24, cols: 28, round: 12, steps: 3 },
  high: { rows: 34, cols: 40, round: 16, steps: 4 },
} as const;

/** Fewer triangles each as the cast grows, so blocking stays interactive. */
export const personDetailFor = (people: number): PersonDetail => people <= 4 ? 'high' : people <= 12 ? 'medium' : 'low';

/** Display shade for unlit views: enough range that round forms still read. */
export const smoothShade = (x: number, y: number, z: number) => .76 + .24 * (-x * .36 - y * .48 + z * .8);

interface Surface { role: Role; positions: Vec3[]; triangles: number[]; normals: Vec3[] }

function vertexNormals(positions: readonly Vec3[], triangles: readonly number[]): Vec3[] {
  const sums = positions.map((): Vec3 => [0, 0, 0]);
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [positions[triangles[i]], positions[triangles[i + 1]], positions[triangles[i + 2]]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let k = 0; k < 3; k++) for (let axis = 0; axis < 3; axis++) sums[triangles[i + k]][axis] += n[axis];
  }
  return sums.map((n): Vec3 => {
    const length = Math.hypot(...n);
    return length > 1e-12 ? [n[0] / length, n[1] / length, n[2] / length] : [0, 0, 1];
  });
}

/**
 * Closed surface from rings of equal size running anticlockwise about the axis from `start`
 * to `end`. Both ends close on a single vertex, so normals stay continuous everywhere.
 */
function closedLoft(role: Role, start: Vec3, rings: readonly Vec3[][], end: Vec3): Surface {
  const size = rings[0].length;
  const positions: Vec3[] = [start, ...rings.flat(), end];
  const triangles: number[] = [];
  const at = (ring: number, i: number) => 1 + ring * size + (i % size);
  const last = positions.length - 1;
  for (let i = 0; i < size; i++) {
    triangles.push(0, at(0, i + 1), at(0, i));
    for (let r = 0; r + 1 < rings.length; r++) {
      triangles.push(at(r, i), at(r, i + 1), at(r + 1, i + 1), at(r, i), at(r + 1, i + 1), at(r + 1, i));
    }
    triangles.push(at(rings.length - 1, i), at(rings.length - 1, i + 1), last);
  }
  return { role, positions, triangles, normals: vertexNormals(positions, triangles) };
}

function catmullRom(values: readonly number[][], steps: number): number[][] {
  const result: number[][] = [];
  for (let i = 0; i + 1 < values.length; i++) {
    const p0 = values[Math.max(0, i - 1)], p1 = values[i], p2 = values[i + 1], p3 = values[Math.min(values.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      result.push(p1.map((v, k) => .5 * (2 * v + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * v + 4 * p2[k] - p3[k]) * t * t
        + (3 * v - p0[k] - 3 * p2[k] + p3[k]) * t * t * t)));
    }
  }
  result.push(values[values.length - 1]);
  return result;
}

const add = (a: Vec3, b: Vec3, scale = 1): Vec3 => [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/**
 * Tapered limb along a smooth path with rounded ends. Each control point is
 * [x, y, z, radius across y, radius across the other axis].
 */
function tube(role: Role, control: readonly number[][], round: number, steps: number): Surface {
  const path = catmullRom(control, steps);
  const points = path.map((p): Vec3 => [p[0], p[1], p[2]]);
  const tangents = points.map((_, i) => unit(add(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)], -1)));
  // Carry the side axis along the path so the rings never twist.
  let side = unit(add([0, 1, 0], tangents[0], -tangents[0][1]));
  const frames = tangents.map(tangent => {
    const d = side[0] * tangent[0] + side[1] * tangent[1] + side[2] * tangent[2];
    side = unit(add(side, tangent, -d));
    return { side, other: cross(tangent, side) };
  });
  const ring = (centre: Vec3, i: number, a: number, b: number) => Array.from({ length: round }, (_, k) => {
    const angle = k * 2 * Math.PI / round;
    return add(add(centre, frames[i].side, Math.cos(angle) * a), frames[i].other, Math.sin(angle) * b);
  });
  const rings: Vec3[][] = [];
  const caps = Math.max(2, Math.round(round / 5));
  const cap = (i: number, sign: number) => {
    const [, , , a, b] = path[i];
    return Array.from({ length: caps }, (_, k) => {
      const angle = (k + 1) / (caps + 1) * Math.PI / 2;
      return ring(add(points[i], tangents[i], sign * Math.cos(angle) * Math.min(a, b)), i, a * Math.sin(angle), b * Math.sin(angle));
    });
  };
  rings.push(...cap(0, -1));
  path.forEach((p, i) => rings.push(ring(points[i], i, p[3], p[4])));
  const end = path.length - 1;
  rings.push(...cap(end, 1).reverse());
  return closedLoft(role, add(points[0], tangents[0], -Math.min(path[0][3], path[0][4])), rings,
    add(points[end], tangents[end], Math.min(path[end][3], path[end][4])));
}

function ellipsoid(role: Role, centre: Vec3, radii: Vec3, round: number): Surface {
  const rows = Math.max(5, Math.round(round / 2));
  const rings = Array.from({ length: rows - 1 }, (_, r) => {
    const polar = (r + 1) / rows * Math.PI;
    return Array.from({ length: round }, (_, k): Vec3 => {
      const angle = k * 2 * Math.PI / round;
      return [centre[0] + radii[0] * Math.sin(polar) * Math.cos(angle), centre[1] + radii[1] * Math.sin(polar) * Math.sin(angle),
        centre[2] - radii[2] * Math.cos(polar)];
    });
  });
  return closedLoft(role, [centre[0], centre[1], centre[2] - radii[2]], rings, [centre[0], centre[1], centre[2] + radii[2]]);
}

/** Head profile, chin (0) to crown (1), in head heights: [t, front, back, half width]. */
const HEAD = [
  [0, .25, .17, .025], [.035, .33, .08, .12], [.1, .375, -.04, .2], [.19, .39, -.15, .255], [.3, .395, -.27, .29],
  [.4, .4, -.36, .312], [.52, .41, -.43, .338], [.63, .415, -.455, .352], [.74, .4, -.455, .354],
  [.85, .34, -.415, .31], [.93, .235, -.32, .225], [.975, .12, -.22, .13], [1, -.04, -.06, .004],
];

function headProfile(t: number): [front: number, back: number, width: number] {
  let i = 0;
  while (i < HEAD.length - 2 && t > HEAD[i + 1][0]) i++;
  const p0 = HEAD[Math.max(0, i - 1)], p1 = HEAD[i], p2 = HEAD[i + 1], p3 = HEAD[Math.min(HEAD.length - 1, i + 2)];
  const span = p2[0] - p1[0];
  const u = Math.max(0, Math.min(1, (t - p1[0]) / span));
  return [1, 2, 3].map(k => {
    // Cubic Hermite with slopes per unit t, since the rows are unevenly spaced.
    const m1 = (p2[k] - p0[k]) / (p2[0] - p0[0]) * span;
    const m2 = (p3[k] - p1[k]) / (p3[0] - p1[0]) * span;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[k] + (u3 - u2) * m2;
  }) as [number, number, number];
}

const bell = (value: number, spread: number) => Math.exp(-((value / spread) ** 2));

/** How far the face moves forward of the plain egg, in head heights. */
function faceRelief(y: number, t: number): number {
  const side = Math.abs(y);
  // Nose: a ridge that grows from the bridge to the tip, then tucks in under it.
  const ramp = t >= .355 ? Math.max(0, Math.min(1, (.58 - t) / .225)) : bell(t - .355, .042);
  const nose = .125 * Math.pow(ramp, 1.25) * bell(y, .038 + .035 * ramp) + .022 * bell(t - .35, .03) * bell(side - .055, .028);
  const sockets = -.062 * bell(side - .135, .068) * bell(t - .515, .055);
  const brow = .028 * bell(t - .595, .035) * bell(side - .11, .14);
  const cheeks = .012 * bell(side - .2, .08) * bell(t - .4, .08);
  const lips = .022 * bell(t - .245, .022) * bell(y, .09) + .017 * bell(t - .19, .022) * bell(y, .075)
    - .016 * bell(t - .217, .009) * bell(y, .085) - .014 * bell(t - .145, .025) * bell(y, .1);
  const chin = .022 * bell(t - .065, .055) * bell(y, .11);
  return nose + sockets + brow + cheeks + lips + chin;
}

/** A point on the head surface, `angle` 0 facing forward; `grow` offsets it outwards (hair). */
function headPoint(t: number, angle: number, grow: number): Vec3 {
  const [front, back, width] = headProfile(t);
  const centre = (front + back) / 2, depth = (front - back) / 2;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  // Slightly squarer than an ellipse: flatter face and temples.
  const round = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), .88);
  const y = (width + grow) * round(sin);
  let x = centre + (depth + grow) * round(cos);
  if (cos > 0) x += faceRelief(y, t) * Math.min(1, cos * 2);
  return [x, y, t];
}

/** Columns crowd towards the face, where the detail is. */
const headAngles = (cols: number) => Array.from({ length: cols }, (_, i) => {
  const u = i * 2 * Math.PI / cols;
  return u - .45 * Math.sin(u);
});

function headSurfaces(chin: Vec3, size: number, detail: PersonDetail, hair: boolean): Surface[] {
  const { rows, cols, round, steps } = RESOLUTION[detail];
  const place = ([x, y, z]: Vec3): Vec3 => [chin[0] + x * size, chin[1] + y * size, chin[2] + z * size];
  const angles = headAngles(cols);
  const rings = Array.from({ length: rows - 1 }, (_, r) => angles.map(angle => place(headPoint((r + 1) / rows, angle, 0))));
  const surfaces = [closedLoft('skin', place([.21, 0, 0]), rings, place([-.05, 0, 1]))];

  if (hair) {
    const hairline = (angle: number) => {
      const a = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) / Math.PI;
      const curve = [[0, .83], [.18, .8], [.3, .68], [.42, .6], [.55, .56], [.68, .36], [.82, .24], [1, .2]];
      const i = Math.max(1, curve.findIndex(([at]) => at >= a));
      const [a0, v0] = curve[i - 1], [a1, v1] = curve[i];
      return v0 + (v1 - v0) * (a - a0) / (a1 - a0);
    };
    const bands = Math.round(rows / 2);
    const shell = Array.from({ length: bands }, (_, r) => angles.map(angle => {
      const low = hairline(angle);
      // Rows crowd towards the crown so it closes as a dome.
      const f = 1 - Math.pow(1 - r / bands, 1.6);
      // The edge starts inside the scalp, so the hairline has no step.
      const grow = -.012 + .05 * Math.min(1, f * 4);
      const t = low + (1 - low) * f;
      const [x, y, z] = headPoint(t, angle, grow);
      return place([x, y, z + Math.max(0, grow) * Math.pow(t, 8)]);
    }));
    // The underside of the cap stays inside the head.
    surfaces.push(closedLoft('hair', place([-.05, 0, .55]), shell, place([-.05, 0, 1.038])));
  }

  for (const side of [-1, 1]) {
    const skinX = (t: number, y: number) => {
      const [front, back, width] = headProfile(t);
      const s = Math.pow(Math.min(1, Math.abs(y) / width), 1 / .88);
      return (front + back) / 2 + (front - back) / 2 * Math.pow(Math.sqrt(1 - s * s), .88) + faceRelief(y, t);
    };
    surfaces.push(ellipsoid('eyes', place([skinX(.515, .135) - .016, side * .135, .515]),
      [.028 * size, .055 * size, .025 * size], round));
    surfaces.push(tube('hair', [.065, .135, .215].map((y, i) => {
      const t = [.583, .598, .585][i];
      const r = (i === 2 ? .007 : .012) * size;
      return [...place([skinX(t, y) - .004, side * y, t]), r, r];
    }), 8, steps));
    // Ear: a rim standing clear of the head, open towards the face.
    const earAt = (x: number, out: number, t: number) => [...place([x, side * (headProfile(t)[2] + out * .7 - .004), t]), .022 * size, .022 * size];
    surfaces.push(tube('skin', [
      earAt(-.02, -.005, .53), earAt(-.045, .032, .565), earAt(-.11, .045, .535),
      earAt(-.105, .032, .45), earAt(-.06, .012, .37), earAt(-.025, -.008, .375),
    ], 10, steps));
    surfaces.push(ellipsoid('skin', place([-.062, side * (headProfile(.46)[2] - .004), .46]),
      [.052 * size, .026 * size, .095 * size], round));
  }
  const lip = (t: number, half: number, r: number) => tube('lips', [-1, -.5, 0, .5, 1].map(f => {
    const y = f * half;
    const [front, back, width] = headProfile(t);
    const s = Math.pow(Math.min(1, Math.abs(y) / width), 1 / .88);
    const x = (front + back) / 2 + (front - back) / 2 * Math.pow(Math.sqrt(1 - s * s), .88) + faceRelief(y, t);
    const radius = r * size * (1 - .65 * f * f);
    return [...place([x - r * .65, y, t]), radius, radius];
  }), 8, steps);
  surfaces.push(lip(.238, .085, .013), lip(.194, .072, .014));
  return surfaces;
}

/** Torso rows: [z as a share of height, front, back, half width, squareness]. */
const TORSO = [
  [.482, .032, -.036, .05], [.5, .046, -.055, .079], [.525, .05, -.063, .09], [.555, .049, -.058, .089],
  [.59, .046, -.045, .08], [.622, .045, -.041, .077], [.66, .05, -.045, .083], [.7, .061, -.052, .093],
  [.735, .066, -.058, .101], [.77, .061, -.06, .108], [.8, .047, -.056, .111], [.822, .034, -.054, .097],
  [.837, .031, -.056, .067], [.849, .025, -.052, .042],
];
const WAIST_ROWS = 4;

function torsoSurfaces(h: number, lift: number, detail: PersonDetail): Surface[] {
  const { round, steps } = RESOLUTION[detail];
  const cols = round + 8;
  const rows = catmullRom(TORSO, steps);
  const rings = rows.map(([z, front, back, half]) => Array.from({ length: cols }, (_, i) => {
    const angle = i * 2 * Math.PI / cols;
    const square = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), .82);
    return [h * ((front + back) / 2 + (front - back) / 2 * square(Math.cos(angle))), h * half * square(Math.sin(angle)), lift + h * z] as Vec3;
  }));
  const whole = closedLoft('shirt', [0, 0, lift + h * .472], rings, [-.012 * h, 0, lift + h * .851]);
  // Split by colour after the normals are computed, so the waist stays smooth.
  const waist = 1 + WAIST_ROWS * steps * cols;
  const trousers: number[] = [], shirt: number[] = [];
  for (let i = 0; i < whole.triangles.length; i += 3) {
    const triangle = whole.triangles.slice(i, i + 3);
    (Math.min(...triangle) < waist ? trousers : shirt).push(...triangle);
  }
  return [{ ...whole, triangles: shirt }, { ...whole, role: 'trousers', triangles: trousers }];
}

function bodySurfaces(h: number, seated: boolean, detail: PersonDetail, hair: boolean): Surface[] {
  const { round, steps } = RESOLUTION[detail];
  // Sitting drops the upper body by the length of the thigh, onto a seat about .26h high.
  const lift = seated ? -.22 * h : 0;
  const s = (x: number, y: number, z: number, a: number, b = a) => [x * h, y * h, z * h, a * h, b * h];
  const limb = (role: Role, points: number[][]) => tube(role, points, round, steps);
  const surfaces = [...torsoSurfaces(h, lift, detail)];
  surfaces.push(tube('skin', [s(-.012, 0, .815, .038), s(-.008, 0, .845, .033), s(-.002, 0, .875, .031), s(0, 0, .9, .03)]
    .map(([x, y, z, a, b]) => [x, y, z + lift, a, b]), round, steps));
  const chin = .862;
  // Crown plus hair is exactly the actor's height.
  const headSize = h * (1 - chin) / 1.038;
  surfaces.push(...headSurfaces([0, 0, h * chin + lift], headSize, detail, hair));

  for (const side of [-1, 1]) {
    const up = (z: number) => z + lift / h;
    const y = (v: number) => side * v;
    const elbow = seated ? [.018, .142, .39] : [-.012, .138, .625];
    const wrist = seated ? [.135, .082, .338] : [.008, .145, .482];
    // Sleeve: shoulder, bicep, elbow, forearm, cuff.
    const shoulder = [-.008, .11, up(.783)];
    const mix = (a: number[], b: number[], f: number) => a.map((v, i) => v + (b[i] - v) * f);
    const arm = (p: number[], r: number) => s(p[0], y(p[1]), p[2], r);
    surfaces.push(limb('shirt', [
      arm([-.008, .082, up(.8)], .024), arm(shoulder, .031), arm(mix(shoulder, elbow, .45), .027),
      arm(elbow, .022), arm(mix(elbow, wrist, .3), .024), arm(mix(elbow, wrist, .75), .018), arm(wrist, .0155),
    ]));
    const direction = unit([wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]]);
    const along = (d: number, x = 0, inward = 0) => [wrist[0] + direction[0] * d + x, y(wrist[1] - inward), wrist[2] + direction[2] * d];
    // Hand: thin across the palm, wide from thumb to little finger (laid flat when seated).
    const hand = (d: number, thick: number, wide: number) => {
      const p = along(d);
      return seated ? s(p[0], p[1], p[2], wide, thick) : s(p[0], p[1], p[2], thick, wide);
    };
    surfaces.push(limb('skin', [hand(.002, .012, .016), hand(.03, .012, .027), hand(.06, .009, .025), hand(.09, .007, .016)]));
    const thumb = seated
      ? [s(wrist[0] + .01, y(wrist[1] - .014), wrist[2], .01), s(wrist[0] + .032, y(wrist[1] - .034), wrist[2] - .004, .009),
        s(wrist[0] + .052, y(wrist[1] - .037), wrist[2] - .006, .007)]
      : [s(along(.012, .012)[0], y(wrist[1] - .004), wrist[2] - .012, .01), s(along(.03, .028)[0], y(wrist[1] - .009), wrist[2] - .032, .009),
        s(along(.05, .033)[0], y(wrist[1] - .012), wrist[2] - .052, .007)];
    surfaces.push(limb('skin', thumb));

    const hip = [0, .05, seated ? .29 : .515];
    const knee = seated ? [.232, .066, .292] : [.004, .056, .285];
    const ankle = seated ? [.238, .07, .045] : [-.01, .06, .045];
    const leg = (p: number[], r: number) => s(p[0], y(p[1]), p[2], r);
    const thigh = [leg(hip, .044), leg(mix(hip, knee, .22), .047), leg(mix(hip, knee, .65), .037), leg(mix(hip, knee, .92), .029)];
    const bend = seated ? [leg(mix(knee, [.19, knee[1], knee[2]], .2), .03), leg([.228, .066, .28], .029), leg([.235, .067, .25], .028)]
      : [leg(knee, .029)];
    surfaces.push(limb('trousers', [...thigh, ...bend,
      leg(mix(knee, ankle, .3), .032), leg(mix(knee, ankle, .65), .025), leg(ankle, .019)]));
    const foot = (dx: number, z: number, wide: number, tall: number) => s(ankle[0] + dx, y(ankle[1] + Math.max(0, dx) * .08), z, wide, tall);
    surfaces.push(limb('shoes', [foot(-.022, .025, .024, .025), foot(.01, .029, .027, .029), foot(.055, .022, .029, .022), foot(.095, .016, .025, .016)]));
  }
  return surfaces;
}

const cache = new Map<string, MannequinPart[]>();

/** One part per colour, feet on z = 0 and, standing, the top of the head at `heightMm`. */
export function buildMannequin({ heightMm, seated, color, detail, hair = true }: MannequinOptions): MannequinPart[] {
  const key = [heightMm, seated, color, detail, hair].join('|');
  const cached = cache.get(key);
  if (cached) return cached;
  const colors: Record<Role, string> = { shirt: color, skin: SKIN, hair: HAIR, trousers: TROUSERS, shoes: SHOES, eyes: EYES, lips: LIPS };
  const parts = new Map<Role, MannequinPart>();
  for (const surface of bodySurfaces(heightMm, seated, detail, hair)) {
    let part = parts.get(surface.role);
    if (!part) parts.set(surface.role, part = { color: colors[surface.role], positions: [], normals: [], triangles: [] });
    const remap = new Map<number, number>();
    for (const index of surface.triangles) {
      let next = remap.get(index);
      if (next === undefined) {
        const [x, y, z] = surface.positions[index];
        next = part.positions.push([x, y, Math.max(0, z)]) - 1;
        part.normals.push(surface.normals[index]);
        remap.set(index, next);
      }
      part.triangles.push(next);
    }
  }
  const result = [...parts.values()];
  if (cache.size >= 48) cache.clear();
  cache.set(key, result);
  return result;
}
