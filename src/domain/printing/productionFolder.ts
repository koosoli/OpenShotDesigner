import { createId } from '../ids';
import { isAssetRef } from '../media/imageRef';
import { fitPagePlacement, type PagePlacement } from './pagePlacement';
import { isBlueprintPresentation, isFolderPresentation, type BlueprintPresentation, type FolderPresentation } from './presentation';
import { CONTENTS_SECTION, validPrintPageOverride, type PageLayouts } from './pageLayout';
import { isPacketPageArrangement, type PacketPageArrangement, type PrintSourcePage } from './pageArrangement';
import { isSceneRenderView, type SceneRenderView } from './sceneRenderView';
import { SHOT_LIST_BOARD_SIZES, type ShotListBoardSize } from './shotListPresentation';

export const PRINT_SECTION_LABELS = {
  overview: 'Overview', brief: 'Brief', storybeats: 'Story beats', bible: 'Bible',
  interviews: 'Interviews', delivery: 'Delivery & releases',
  productioncover: 'Production cover', synopsis: 'Synopsis', treatment: 'Treatment',
  noteofintent: 'Note of intent', productionnotes: 'Production notes',
  floorplan: 'Floor Plan Blueprint', shotlist: 'Shot List', storyboard: 'Storyboard',
  linedscript: 'Screenplay', avscript: 'AV Script', sides: 'Script Sides', scriptreports: 'Script Reports',
  stripboard: 'Stripboard', calendar: 'Production Calendar', coverage: 'Coverage Matrix',
  equipment: 'Equipment List', dmx: 'DMX Patch', connections: 'Technical Connections', power: 'Power Plan', rigging: 'Rigging Plot', logistics: 'Load List',
  runofshow: 'Run of Show', continuity: 'Continuity', camerareport: 'Camera Report', soundreport: 'Sound Report',
  dailyprogress: 'Daily Report', moodboard: 'Mood Board', crew: 'Contact List',
  callsheets: 'Call Sheets', shootingschedule: 'Shooting Schedule', locationreport: 'Location Report',
  budgetreport: 'Budget', taskreport: 'Task Report',
};

export type BuiltInPrintSection = keyof typeof PRINT_SECTION_LABELS;
export const isBuiltInPrintSection = (section: string): section is BuiltInPrintSection =>
  Object.hasOwn(PRINT_SECTION_LABELS, section);

export const DEFAULT_PRINT_SECTIONS: BuiltInPrintSection[] = [
  'productioncover', 'floorplan', 'shotlist', 'equipment', 'storyboard', 'calendar',
];

export const PRINT_CATALOG = {
  'Story and client': ['overview', 'brief', 'storybeats', 'bible', 'interviews', 'delivery'],
  'Production documents': ['productioncover', 'synopsis', 'treatment', 'noteofintent', 'productionnotes', 'moodboard', 'crew', 'locationreport', 'budgetreport', 'taskreport'],
  'Plans and coverage': ['floorplan', 'shotlist', 'storyboard', 'coverage'],
  'Script': ['linedscript', 'avscript', 'sides', 'scriptreports'],
  'Scheduling and set reports': ['calendar', 'callsheets', 'stripboard', 'shootingschedule', 'runofshow', 'dailyprogress', 'continuity', 'camerareport', 'soundreport'],
  'Equipment and technical': ['equipment', 'dmx', 'connections', 'power', 'rigging', 'logistics'],
} satisfies Record<string, readonly BuiltInPrintSection[]>;

export const CALENDAR_PRINT_VIEWS = ['list', 'timeline', 'month'] as const;
export type CalendarPrintView = (typeof CALENDAR_PRINT_VIEWS)[number];

export interface FolderPdf {
  id: string;
  name: string;
  pages: number;
  assetId?: string;
}

/** A zoomed and panned portion of the floor plan, in the studio's zoom / pan units. */
export interface BlueprintPortion { id: string; name?: string; z: number; panX: number; panY: number }

export const isBlueprintPortion = (value: unknown): value is BlueprintPortion => isRecord(value) &&
  typeof value.id === 'string' && value.id.length > 0 && value.id.length <= 100 &&
  (value.name === undefined || (typeof value.name === 'string' && value.name.length <= 120)) &&
  typeof value.z === 'number' && Number.isFinite(value.z) && value.z >= 1 && value.z <= 20 &&
  typeof value.panX === 'number' && Number.isFinite(value.panX) &&
  typeof value.panY === 'number' && Number.isFinite(value.panY);

export interface FolderPrintOptions {
  calendar?: { views: CalendarPrintView[]; month?: string };
  floorplan?: {
    blueprint: boolean; scene3d: boolean; format?: BlueprintPresentation; sceneView?: SceneRenderView;
    /** Scenes (setups) whose plans print, in project order. Absent means only the scene open in the studio. */
    sceneIds?: string[];
    /** Saved portions of the blueprint; each prints as its own page. Absent means the live view. */
    views?: BlueprintPortion[];
  };
  linedscript?: { scope: 'lined' | 'full'; titlePage: boolean; bold: boolean; sceneNumbers: boolean; /** Shot linings: on (default), off (clean script) or both. */ linings?: 'lined' | 'plain' | 'both' };
  equipment?: { scope: 'current' | 'all'; contents: 'all' | 'gear' | 'props' };
  storyboard?: { omitBlank: boolean };
  shotlist?: { thumbnails: boolean; thumbnailSize: ShotListBoardSize; /** Shots of every scene, not just the open one. */ allScenes?: boolean };
  /** Order in which scenes print (floor plans, shot list); scenes not listed follow in project order. */
  sceneOrder?: string[];
  /** Technical connections: which pages to print, and for which diagrams (all when absent). */
  connections?: { diagrams: boolean; patchLists: boolean; diagramIds?: string[] };
}

export interface ProductionFolder {
  sections: string[];
  pdfs?: FolderPdf[];
  placements?: Record<string, PagePlacement>;
  options?: FolderPrintOptions;
  presentation?: FolderPresentation;
  pageLayouts?: PageLayouts;
  callSheetDayIds?: string[];
  pageArrangement?: PacketPageArrangement;
}

export function togglePrintView<T>(selected: readonly T[], view: T, order: readonly T[]): T[] {
  const next = new Set(selected);
  if (next.has(view) && next.size > 1) next.delete(view);
  else next.add(view);
  return order.filter((item) => next.has(item));
}

export function cloneProductionFolder(folder: ProductionFolder, dayIds?: Map<string, string>): ProductionFolder {
  const ids = new Map(folder.pdfs?.map((pdf) => [pdf.id, createId('folder-pdf')]));
  const remap = (id: string) => ids.get(id) ?? id;
  const copy = structuredClone(folder);
  const mapSources = (pages?: PrintSourcePage[]) => pages?.flatMap((page) => {
    const dayId = page.dayId && dayIds ? dayIds.get(page.dayId) : page.dayId;
    if (page.dayId && !dayId) return [];
    return [{ ...page, section: remap(page.section), ...(dayId ? { dayId } : {}) }];
  });
  return {
    ...copy, sections: copy.sections.map(remap),
    ...(copy.pdfs ? { pdfs: copy.pdfs.map((pdf) => ({ ...pdf, id: remap(pdf.id) })) } : {}),
    ...(copy.placements ? { placements: Object.fromEntries(Object.entries(copy.placements).map(([id, value]) => [remap(id), value])) } : {}),
    ...(copy.pageLayouts ? { pageLayouts: Object.fromEntries(Object.entries(copy.pageLayouts).map(([id, value]) => [remap(id), value])) } : {}),
    ...(copy.callSheetDayIds && dayIds ? { callSheetDayIds: copy.callSheetDayIds.flatMap((id) => {
      const next = dayIds.get(id);
      return next ? [next] : [];
    }) } : {}),
    ...(copy.pageArrangement ? { pageArrangement: {
      order: mapSources(copy.pageArrangement.order), removed: mapSources(copy.pageArrangement.removed),
    } } : {}),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

export function isProductionFolder(value: unknown): value is ProductionFolder {
  if (!isRecord(value) || !Array.isArray(value.sections) ||
      value.sections.length !== new Set(value.sections).size) return false;
  const ids = new Set<string>();
  if (value.pdfs !== undefined && (!Array.isArray(value.pdfs) || !value.pdfs.every((pdf: unknown) => {
    if (!isRecord(pdf) || typeof pdf.id !== 'string' || !pdf.id.startsWith('folder-pdf-') ||
      ids.has(pdf.id) || typeof pdf.name !== 'string' || !pdf.name.trim() ||
      !Number.isSafeInteger(pdf.pages) || Number(pdf.pages) < 1 ||
      (pdf.assetId !== undefined && (typeof pdf.assetId !== 'string' || !isAssetRef(pdf.assetId)))) return false;
    ids.add(pdf.id);
    return true;
  }))) return false;
  const known = (id: unknown): id is string => typeof id === 'string' && (isBuiltInPrintSection(id) || ids.has(id));
  if (!value.sections.every(known)) return false;
  if (value.pageArrangement !== undefined && !isPacketPageArrangement(value.pageArrangement, known)) return false;
  if (value.callSheetDayIds !== undefined && (!Array.isArray(value.callSheetDayIds) ||
      value.callSheetDayIds.length !== new Set(value.callSheetDayIds).size ||
      !value.callSheetDayIds.every((id) => typeof id === 'string' && id.length > 0))) return false;
  if (value.placements !== undefined && (!isRecord(value.placements) ||
    !Object.entries(value.placements).every(([id, placement]) => {
      if (!known(id) || !isRecord(placement)) return false;
      const { x, y, scale } = placement;
      if (typeof x !== 'number' || typeof y !== 'number' || typeof scale !== 'number') return false;
      const fitted = fitPagePlacement({ x, y, scale });
      return x === fitted.x && y === fitted.y && scale === fitted.scale;
    }))) return false;
  if (value.pageLayouts !== undefined && (!isRecord(value.pageLayouts) ||
      !Object.entries(value.pageLayouts).every(([section, pages]) =>
        (section === CONTENTS_SECTION || known(section)) && isRecord(pages) &&
        Object.entries(pages).every(([page, settings]) => /^[1-9]\d{0,7}$/.test(page) && validPrintPageOverride(settings))))) return false;
  return (value.options === undefined || validOptions(value.options)) &&
    (value.presentation === undefined || isFolderPresentation(value.presentation));
}

function validOptions(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const { calendar, floorplan, linedscript, equipment, storyboard, shotlist, connections, sceneOrder } = value;
  return (sceneOrder === undefined || (Array.isArray(sceneOrder) && sceneOrder.length <= 500 &&
      sceneOrder.every((id) => typeof id === 'string' && id.length <= 200))) &&
    (calendar === undefined || (isRecord(calendar) && Array.isArray(calendar.views) &&
      calendar.views.length > 0 && calendar.views.length === new Set(calendar.views).size &&
      calendar.views.every((view) => CALENDAR_PRINT_VIEWS.some((choice) => choice === view)) &&
      (calendar.month === undefined || (typeof calendar.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(calendar.month))))) &&
    (floorplan === undefined || (isRecord(floorplan) && typeof floorplan.blueprint === 'boolean' &&
      typeof floorplan.scene3d === 'boolean' && (floorplan.blueprint || floorplan.scene3d) &&
      (floorplan.sceneView === undefined || isSceneRenderView(floorplan.sceneView)) &&
      (floorplan.views === undefined || (Array.isArray(floorplan.views) && floorplan.views.length <= 50 &&
        floorplan.views.every(isBlueprintPortion))) &&
      (floorplan.sceneIds === undefined || (Array.isArray(floorplan.sceneIds) && floorplan.sceneIds.length <= 500 &&
        floorplan.sceneIds.every((id) => typeof id === 'string' && id.length <= 200))) &&
      (floorplan.format === undefined || isBlueprintPresentation(floorplan.format)))) &&
    (linedscript === undefined || (isRecord(linedscript) && (linedscript.scope === 'lined' || linedscript.scope === 'full') &&
      typeof linedscript.titlePage === 'boolean' && typeof linedscript.bold === 'boolean' && typeof linedscript.sceneNumbers === 'boolean' &&
      (linedscript.linings === undefined || linedscript.linings === 'lined' || linedscript.linings === 'plain' || linedscript.linings === 'both'))) &&
    (equipment === undefined || (isRecord(equipment) && (equipment.scope === 'current' || equipment.scope === 'all') &&
      (equipment.contents === 'all' || equipment.contents === 'gear' || equipment.contents === 'props'))) &&
    (storyboard === undefined || (isRecord(storyboard) && typeof storyboard.omitBlank === 'boolean')) &&
    (shotlist === undefined || (isRecord(shotlist) && typeof shotlist.thumbnails === 'boolean' &&
      (shotlist.allScenes === undefined || typeof shotlist.allScenes === 'boolean') &&
      SHOT_LIST_BOARD_SIZES.some((size) => size === shotlist.thumbnailSize))) &&
    (connections === undefined || (isRecord(connections) && typeof connections.diagrams === 'boolean' &&
      typeof connections.patchLists === 'boolean' && (connections.diagrams || connections.patchLists) &&
      (connections.diagramIds === undefined || (Array.isArray(connections.diagramIds) &&
        connections.diagramIds.every((id) => typeof id === 'string')))));
}

/** Scenes in print order: the saved order first, then the rest in project order. Each scene once. */
export function orderPrintScenes<T extends { id: string }>(setups: readonly T[], order: readonly string[] | undefined): T[] {
  const byId = new Map<string, T>();
  for (const setup of setups) if (!byId.has(setup.id)) byId.set(setup.id, setup);
  const out: T[] = [];
  const seen = new Set<string>();
  for (const id of order ?? []) {
    const setup = byId.get(id);
    if (setup && !seen.has(id)) { out.push(setup); seen.add(id); }
  }
  for (const [id, setup] of byId) if (!seen.has(id)) out.push(setup);
  return out;
}

/** Move one scene up (-1) or down (+1) in the print order; returns the new full order. */
export function moveScenePrintOrder(setups: readonly { id: string }[], order: readonly string[] | undefined, id: string, delta: -1 | 1): string[] {
  const ids = orderPrintScenes(setups, order).map((setup) => setup.id);
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  return ids;
}

/** Scenes ticked for floor-plan printing, in print order. Empty when none are chosen (the open scene prints). */
export function floorPlanSceneSetups<T extends { id: string }>(
  setups: readonly T[], sceneIds: readonly string[] | undefined, order?: readonly string[],
): T[] {
  if (!sceneIds?.length) return [];
  const wanted = new Set(sceneIds);
  return orderPrintScenes(setups, order).filter((setup) => wanted.has(setup.id));
}
