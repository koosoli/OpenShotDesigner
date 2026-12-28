import type { FloorPlanElement, GridSettings, PlanLayer } from '../../types';
import { getSymbolById } from '../assets';
import { diningFurnitureLayout, FURNITURE_MODELS, getFurnitureModel } from '../assets/furnitureModels';
import { convertLength } from '../units';
import { cameraPreview, cameraSymbolPreview } from './cameraPreview';
import type { EquipmentPart } from './equipmentPreviewGeometry';
import { lightPreview, lightingSymbolPreview } from './lightPreview';
import { aimedLightParts } from './lightAim';
import { vehiclePreview } from './vehiclePreview';
import { scenePropPreview } from './scenePropPreview';
import { offerEquipmentPreview } from './offerEquipmentPreview';
import { productionAssetPreview } from './productionAssetPreview';
import { elementElevationMm } from './elevation';
import { pathAssetPreview } from './pathAssetPreview';
import { buildPlanArchitecture } from './planArchitecture';
import { dollyTrackGaugeMm } from './dollyTrackDimensions';
import { buildMannequin, personDetailFor, type PersonDetail } from './mannequinMesh';
import { getCachedModelMesh } from './modelMeshCache';

export interface PreviewSolid {
  wallId: string;
  emitting?: boolean;
  reflecting?: boolean;
  reflectingWall?: boolean;
  color: string;
  corners: { x: number; y: number; z: number }[];
  /**
   * Smooth triangle mesh (people). When present, `corners` are its vertices rather than
   * a prism; `normals` match them and `triangles` indexes them, anticlockwise from outside.
   */
  smooth?: {
    normals: { x: number; y: number; z: number }[];
    triangles: number[];
    /** UV per vertex (imported models); absent = untextured. */
    uvs?: { u: number; v: number }[];
  };
  /** Base-colour texture image in the asset store (imported models). */
  textureAssetId?: string;
  /** PBR-ish material response, 0..1; absent = matte default. */
  roughness?: number;
  metalness?: number;
}

const BOX_RIM = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const ROUND_RIM = Array.from({ length: 24 }, (_, index) => {
  const angle = index * 2 * Math.PI / 24;
  return [Math.cos(angle), Math.sin(angle)];
});

/**
 * Simple massing models. Vertical sizes without source data are illustrative.
 * `lightTiltDeg` is the scene's default beam tilt for lights with no stored tilt, so lamp heads
 * sit where their beams point.
 */
export function buildAssetPreview(elements: FloorPlanElement[], layers: PlanLayer[] | undefined, grid: GridSettings,
  options: { lightTiltDeg?: number; personDetail?: PersonDetail } = {}): PreviewSolid[] {
  const scale = convertLength(1, grid.unit, 'mm') / grid.pixelsPerUnit;
  if (!Number.isFinite(scale) || scale <= 0) return [];
  const hidden = new Set(layers?.filter((layer) => !layer.visible).map((layer) => layer.id));
  const hostedOpenings = new Set(elements.some(e => e.type === 'door' || e.type === 'window')
    ? buildPlanArchitecture(elements, layers, grid)?.walls.flatMap(w => w.openings.map(o => o.elementId)) : []);
  const personDetail = options.personDetail ?? personDetailFor(elements.filter(e => e.type === 'actor').length);
  return elements.flatMap((element) => {
    if (element.visible === false || hidden.has(element.layerId ?? '') || ![element.x, element.y, element.rotation].every(Number.isFinite)) return [];
    const angle = element.rotation * Math.PI / 180;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const place = (u: number, v: number, z: number) => ({
      x: element.x * scale + u * c - v * s, y: element.y * scale + u * s + v * c, z: z + elementElevationMm(element),
    });
    const placeEquipment = (parts: EquipmentPart[], scaleX = 1, scaleY = 1, facingUp = false): PreviewSolid[] => parts.map(({ color, corners, emitting, reflecting }) => ({
      emitting,
      reflecting,
      wallId: element.id,
      color,
      corners: corners.map(({ x, y, z }) => facingUp ? place(y * scaleX, -x * scaleY, z) : place(x * scaleX, y * scaleY, z)),
    }));
    const box = (
      width: number, depth: number, bottom: number, top: number, color: string,
      offsetX = 0, offsetY = 0, round = false, heading = 0,
    ): PreviewSolid => {
      const rim = round ? ROUND_RIM : BOX_RIM;
      const cos = Math.cos(heading);
      const sin = Math.sin(heading);
      return {
        wallId: element.id,
        color,
        corners: [bottom, top].flatMap((z) =>
          rim.map(([a, b]) => {
            const localX = a * width / 2;
            const localY = b * depth / 2;
            const u = localX * cos - localY * sin + offsetX;
            const v = localX * sin + localY * cos + offsetY;
            return place(u, v, z);
          })),
      };
    };
    switch (element.type) {
      case 'door':
      case 'window': {
        // Hosted panels are already emitted by buildWallPreview. Detached ones
        // still need a model, rather than disappearing outside a wall.
        if (hostedOpenings.has(element.id)) return [];
        const model = productionAssetPreview(undefined, element.type === 'door' ? 'arch.single-door' : 'arch.window', '#a5b4c3');
        return model ? placeEquipment(model.parts, element.width * scale / model.footprint[0]) : [];
      }
      case 'track':
      case 'road':
      case 'cable':
        // Endpoint paths already use world coordinates, unlike local asset models.
        return pathAssetPreview(element, scale).map(part => ({ ...part, wallId: element.id,
          corners: part.corners.map(p => ({ ...p, z: p.z + elementElevationMm(element) })),
        }));
      case 'actor': {
        const sourceHeight = element.heightCm;
        const height = sourceHeight && Number.isFinite(sourceHeight) && sourceHeight > 0 ? sourceHeight * 10 : 1750;
        return buildMannequin({ heightMm: height, seated: !element.isStanding, color: element.color || '#38bdf8', detail: personDetail })
          .map((part): PreviewSolid => ({
            wallId: element.id,
            color: part.color,
            corners: part.positions.map(([u, v, z]) => place(u, v, z)),
            smooth: {
              normals: part.normals.map(([u, v, z]) => ({ x: u * c - v * s, y: u * s + v * c, z })),
              triangles: part.triangles,
            },
          }));
      }
      case 'prop':
      case 'shape': {
        // Imported 3D model: real mesh when the async cache has it, a
        // footprint box while it loads (or if the asset is missing).
        if (element.type === 'prop' && element.propType === 'imported_model' && element.modelAssetId) {
          const width = Math.max(20, (element.width || 20) * scale);
          const depth = Math.max(20, (element.height || 20) * scale);
          const mesh = getCachedModelMesh(element.modelAssetId, element.modelFormat ?? 'glb');
          if (!mesh) {
            const heightMm = Math.max(100, (element.modelBoundsM?.y ?? 1) * (element.scale3d ?? 1) * 1000);
            return [box(width, depth, 0, heightMm, element.materialColor || element.color || '#94a3b8')];
          }
          const uniform = element.scale3d && Number.isFinite(element.scale3d) && element.scale3d > 0 ? element.scale3d : 1;
          const axis = (value: number | undefined) =>
            (value && Number.isFinite(value) && value > 0 ? value : 1) * uniform * 1000;
          const sx = axis(element.scaleXyz?.x);
          const sy = axis(element.scaleXyz?.y);
          const sz = axis(element.scaleXyz?.z);
          // Centre the footprint on the element and sit the base on the floor:
          // model space is Y-up, plan space is x east / y south / z up, and the
          // model's +Z front faces plan +Y (south) at rotation 0.
          const cx = (mesh.bounds.min[0] + mesh.bounds.max[0]) / 2;
          const cz = (mesh.bounds.min[2] + mesh.bounds.max[2]) / 2;
          return mesh.parts.map((part): PreviewSolid => {
            const corners: PreviewSolid['corners'] = [];
            const normals: { x: number; y: number; z: number }[] = [];
            for (let i = 0; i < part.positions.length; i += 3) {
              corners.push(place(
                (part.positions[i] - cx) * sx,
                (part.positions[i + 2] - cz) * sz,
                (part.positions[i + 1] - mesh.bounds.min[1]) * sy,
              ));
              // Normal: model (x, y, z) -> plan (x, z, y), axis-scaled, then yawed.
              const nx = part.normals[i] / sx;
              const ny = part.normals[i + 2] / sz;
              const nz = part.normals[i + 1] / sy;
              const len = Math.hypot(nx, ny, nz) || 1;
              normals.push({ x: (nx * c - ny * s) / len, y: (nx * s + ny * c) / len, z: nz / len });
            }
            return {
              wallId: element.id,
              color: element.materialColor || part.color || element.color || '#b6bcc0',
              corners,
              smooth: {
                normals,
                triangles: Array.from(part.indices),
                uvs: part.uvs
                  ? Array.from({ length: part.uvs.length / 2 }, (_, i) => ({ u: part.uvs![i * 2], v: part.uvs![i * 2 + 1] }))
                  : undefined,
              },
              textureAssetId: element.materialTextureAssetId,
              roughness: element.materialRoughness ?? part.roughness,
              metalness: element.materialMetalness ?? part.metalness,
            };
          });
        }
        const symbol = element.type === 'shape' && element.symbolId ? getSymbolById(element.symbolId) : undefined;
        const width = Math.max(20, (element.width || 20) * scale);
        const depth = Math.max(20, (element.height || 20) * scale);
        const color = element.color || '#818cf8';
        const propType = element.type === 'prop' ? element.propType : undefined;
        const equipment = (symbol && (offerEquipmentPreview(symbol.id) ?? lightingSymbolPreview(symbol.id) ?? cameraSymbolPreview(symbol.id)))
          ?? vehiclePreview(propType, symbol?.id, color);
        if (equipment) {
          const { parts, footprint: [length, breadth], facingUp } = equipment;
          return placeEquipment(parts, width / (facingUp ? breadth : length), depth / (facingUp ? length : breadth), facingUp);
        }
        const diningKind = propType ?? symbol?.id;
        if (diningKind === 'table_round' || diningKind === 'dining_set' ||
          diningKind === 'arch.dining-table' || diningKind === 'arch.conference-table') {
          return diningFurnitureLayout(diningKind, width, depth, scale).flatMap((placement) => {
            const model = FURNITURE_MODELS[placement.model];
            const scaleX = placement.width / model.width;
            const scaleY = placement.depth / model.depth;
            const heading = placement.rotation * Math.PI / 180;
            const cos = Math.cos(heading);
            const sin = Math.sin(heading);
            return model.boxes.map((piece) => {
              const x = piece.offsetX * scaleX;
              const y = piece.offsetY * scaleY;
              return box(
                piece.width * scaleX, piece.depth * scaleY, piece.bottom, piece.top,
                piece.color ?? placement.color ?? color,
                placement.x + x * cos - y * sin, placement.y + x * sin + y * cos, piece.round, heading,
              );
            });
          });
        }
        const model = getFurnitureModel(propType, symbol?.id);
        if (model) {
          const scaleX = width / model.width;
          const scaleY = depth / model.depth;
          return model.boxes.map((piece) => box(
            piece.width * scaleX, piece.depth * scaleY, piece.bottom, piece.top, piece.color ?? color,
            piece.offsetX * scaleX, piece.offsetY * scaleY, piece.round,
          ));
        }
        // Scene catalogue props (buildings, street furniture, landscape…)
        // get real-height massing here, before the production aliases below
        // would flatten them into generic stage/box models.
        const scene = propType && element.type === 'prop' ? scenePropPreview({
          propType, variant: element.variant, widthMm: width, depthMm: depth, color,
          height3dM: element.height3dM, floors: element.floors,
        }) : null;
        if (scene) {
          return scene.map((piece) => box(
            piece.w, piece.d, piece.bottom, piece.top, piece.color,
            piece.offsetX ?? 0, piece.offsetY ?? 0, piece.round, piece.heading ?? 0,
          ));
        }
        const production = productionAssetPreview(propType, symbol?.id, color);
        if (production) {
          const { parts, footprint: [length, breadth], facingUp } = production;
          return placeEquipment(parts, width / (facingUp ? breadth : length), depth / (facingUp ? length : breadth), facingUp);
        }
        return [box(width, depth, 0, element.type === 'shape' && !symbol ? 30 : 720, color)];
      }
      case 'camera':
        return placeEquipment(cameraPreview(element, dollyTrackGaugeMm(scale)));
      case 'light':
        return placeEquipment(aimedLightParts(element, lightPreview(element), options.lightTiltDeg ?? 0));
      default:
        return [];
    }
  });
}
