import { WRITING_PRINT_SECTIONS, WRITING_TITLES, type WritingKind } from '../../domain/productionWriting/document';
import { appendSectionPages } from './packetPages';
import { createClientSectionPdf } from './clientPdfs';
import { renderSupplementalFolderPdf } from './supplementalFolderPdfs';
import { stampPacketPageNumbers } from './packetPageNumbers';
import type { BlueprintPresentation } from '../../domain/printing/presentation';
import { DEFAULT_BUDGET_SETTINGS, describeRateCard } from '../../domain/budget';
/**
 * One "Download PDF" for every export-studio section (roadmap Phase 3).
 *
 * The studio prints through bespoke views; this module gives each of them a
 * direct-PDF twin without touching the views. Data comes from the same domain
 * builders the views use, so paper and PDF can never disagree — a PDF that
 * resolves its own numbers a second way would be a second source of truth
 * wearing the same filename.
 *
 * Image bytes (storyboard frames, mood-board cards, logo) resolve through the
 * asset store here because object URLs from the UI layer are unreadable to
 * pdf-lib. Anything unresolvable renders as an empty frame, never as a throw:
 * an export with one corrupt image must still deliver the other nineteen
 * pages.
 *
 * Schedule-board, calendar and coverage PDFs live with the SchedulePanel
 * (which already memoises their print models); budget, tasks and readiness
 * PDFs live on their own panels next to the data they print. Everything the
 * export studio itself previews lives here.
 */
import type { ExportSection } from '../../context/WorkspaceUIContext';
import type { AVScriptRow, LightElement, Project, SceneSetup, ScriptLine, Shot } from '../../types';
import { bytesToBlob, downloadBlob } from '../download';
import { resolvePdfImageBytes, resolvePdfRasterBytes } from './imageBytes';
import { currentRevisionColor } from '../../domain/script/revisionColors';
import { PDFDocument } from 'pdf-lib';
import { createProductionWritingPdf } from './productionWritingPdf';
import { filterManifest } from '../../domain/equipment/manifestFilter';
import { defaultCalendarMonth } from '../../domain/scheduling/monthGrid';
import { todayIso } from '../../domain/scheduling/calendarDate';
import { START_SLOT, visibleStoryboardSlots } from '../storyboardFrames';
import { orderedStoryboardShots } from '../storyboardOrder';
import { shotListStoryboards } from './shotListBoards';

export { resolvePdfImageBytes } from './imageBytes';
import {
  attachBreakdownItemsToScenes,
  characterScriptStats,
  pageLabels,
  screenplayLayoutOptions,
} from '../../domain/script';
import { deriveScriptBreakdown } from '../../domain/script/logic';
import {
  castNumbersScheduledOn,
  deriveCharacterReport,
  deriveDood,
} from '../../domain/reports';
import {
  collectFixturePatches,
  findConflicts,
  sortedPatchRows,
} from '../dmxPatch';
import {
  deriveAllScenesEquipment,
  deriveSceneEquipment,
} from '../equipmentList';
import { buildPowerPrintModel } from '../../components/reports/PowerPrintView';
import { buildRiggingPrintModel } from '../../components/reports/RiggingPrintView';
import { buildLogisticsPrintModel } from '../../components/reports/LogisticsPrintView';
import { buildContinuityPrintModel } from '../../components/reports/ContinuityPrintView';
import { buildRunOfShowPrintModel } from '../../components/reports/RunOfShowPrintView';
import { buildDailyProgressPrintModel } from '../../components/reports/DailyProgressPrintView';
import { buildCameraReportPrintModel, buildSoundReportPrintModel } from '../../components/reports/SetReportsPrintView';
import type { TrussCapacityVerdict } from '../../domain/rigging/logic';
import type { ScriptReportsPdfSections } from './scriptReportsPdf';
import { renderFloorPlanSection } from './floorPlanSection';
import {
  buildAvScriptPdfFilename,
  buildCalendarPdfFilename,
  buildContinuityPdfFilename,
  buildCoveragePdfFilename,
  buildDailyProgressPdfFilename,
  buildDmxPatchPdfFilename,
  buildLinedScriptPdfFilename,
  buildLogisticsPdfFilename,
  buildMoodboardPdfFilename,
  buildPdfFilename,
  buildPowerPdfFilename,
  buildRiggingPdfFilename,
  buildRunOfShowPdfFilename,
  buildScriptReportsPdfFilename,
  buildSetReportPdfFilename,
  buildStoryboardPdfFilename,
  buildSidesPdfFilename,
  buildStripboardPdfFilename,
  calendarDaysFromPrintable,
  calendarEventsFromPrintable,
  coverageRowsFromPrintable,
  createAvScriptPdf,
  createCalendarPdf,
  createContinuityPdf,
  createCoveragePdf,
  createDailyProgressPdf,
  createDmxPatchPdf,
  createEquipmentManifestPdf,
  createLinedScriptPdf,
  createLogisticsPdf,
  createMoodboardPdf,
  createPowerPdf,
  createRiggingPdf,
  createRunOfShowPdf,
  createScriptReportsPdf,
  createSetReportPdf,
  createShotListPdf,
  createSidesPdf,
  createStoryboardPdf,
  createStripboardPdf,
  crewSheetCastFromContactList,
  dmxPatchRowsFromSheetRows,
  doodPdfFromDood,
  equipmentManifestItemsFromEquipmentItems,
  runOfShowCuesFromPrintable,
  scriptReportCharactersFromReports,
  scriptReportElementsFromItems,
  scriptReportLocationsFromBreakdown,
  scriptReportScenesFromScenes,
  shotListRowsFromSetups,
  sidesPdfScenesFromLines,
  stripboardDaysFromPrintable,
} from './index';
import {
  buildPrintableCoverageRows,
  buildPrintableStripboardDays,
} from '../../domain/scheduling/stripboardPrint';
import { deriveDaySummary } from '../../domain/scheduling';
import { orderPrintScenes } from '../../domain/printing/productionFolder';
import { buildCrewSheetPdfFilename, createCrewSheetPdf } from './crewSheetPdf';
import { buildConnectionsPdfFilename, createConnectionsPdf, projectDiagramPdfInput } from './connectionsPdf';

export interface FloorPlanSceneSource {
  setup: SceneSetup;
  /** Name of the saved portion, printed in the page subtitle. */
  label?: string;
  prepare: () => Promise<{ svg: SVGSVGElement | null; scene3dSnapshot?: { bytes: Uint8Array; caption: string }; customViewport: boolean }>;
}

export interface SectionPdfContext {
  project: Project;
  activeSetup: SceneSetup;
  scriptLines: ScriptLine[];
  avScriptRows: AVScriptRow[];
  allShots: Shot[];
  /** Set screenplay character cues in bold (export-studio option, off by default). */
  boldScriptCharacters?: boolean;
  /** Print scene numbers in screenplay margins (export-studio option, on by default). */
  showSceneNumbers?: boolean;
  /** Sides selection from the studio; absent means the whole screenplay. */
  sidesSceneIds?: string[] | null;
  sidesCharacter?: string;
  equipmentScope?: 'current' | 'all';
  equipmentContents?: import('../../domain/equipment/manifestFilter').ManifestContents;
  calendarMode?: 'timeline' | 'month' | 'list';
  calendarMonth?: string;
  calendarViews?: readonly NonNullable<SectionPdfContext['calendarMode']>[];
  includeBlueprint?: boolean;
  showPageNumbers?: boolean;
  callSheetDayIds?: string[];
  blueprintFormat?: BlueprintPresentation;
  blueprintHasCustomViewport?: boolean;
  coverTitle?: string;
  showScriptTitlePage?: boolean;
  crewShowRates?: boolean;
  calendarIncludeDetails?: boolean;
  linedScriptLines?: ScriptLine[];
  moodboardId?: string | null;
  /** Live SVG element for the floor-plan blueprint render. */
  floorPlanSvg?: SVGSVGElement | null;
  /**
   * More than one scene's plan to print. Each entry is prepared (rendered on
   * screen) just before its page is captured, one after another.
   */
  floorPlanScenes?: FloorPlanSceneSource[];
  /** Called once the scenes have been captured, to put the studio back on its own scene. */
  floorPlanScenesDone?: () => void;
  scene3dSnapshot?: { bytes: Uint8Array; caption: string };
  omitBlankStoryboardFrames?: boolean;
  /** Shot list: include storyboard frames at this size (as the shot list shows them). */
  /** Screenplay: with shot linings, without, or both one after the other. */
  scriptLinings?: 'lined' | 'plain' | 'both';
  /** How coverage shows on the lined script: highlights, lines (default), both or neither. */
  scriptCoverage?: import('../../domain/script/coverage').CoverageView;
  /** Shot list: print the shots of every scene instead of the open one only. */
  shotListAllScenes?: boolean;
  /** Scene ids in the order they print (shot list across scenes). */
  printSceneOrder?: string[];
  shotListBoards?: { size: import('./shotListPdf').ShotListBoardSize; aspectRatio: number };
  /** Script reports: print only these sections (all when absent). */
  scriptReportSections?: ScriptReportsPdfSections;
  /** A copy that leaves the production: no planning notes, open threads or releases. */
  clientSafe?: boolean;
  /** Storyboard: every scene's frames instead of the open one only. */
  storyboardAllScenes?: boolean;
  /** Shot list: add the screenplay text each shot covers. */
  shotListScript?: boolean;
  /** Technical connections: pages to include and optional diagram subset. */
  connections?: { diagrams: boolean; patchLists: boolean; diagramIds?: string[] };
}

export async function renderWritingSection(kind: WritingKind, project: Project, options?: {
  logo?: Uint8Array;
  showPageNumbers?: boolean;
  title?: string;
}): Promise<RenderedPdf> {
  const title = options?.title || productionTitleOf(project);
  const bytes = await createProductionWritingPdf({
    title, kind, showPageNumbers: options?.showPageNumbers, font: project.productionDocuments?.fonts?.[kind], company: project.productionCompany, blocks: project.productionDocuments?.[kind] ?? [],
    coverStyle: project.productionDocuments?.coverStyle,
    photoCover: project.productionDocuments?.photoCover,
    logoPngBytes: options ? options.logo : await resolveLogoBytes(project),
  });
  const document = WRITING_TITLES[kind].toLowerCase().replaceAll(' ', '-');
  return renderedPdf(bytes, buildPdfFilename({ production: title, document }));
}

/** File name for a single script report printed on its own. */
const SCRIPT_REPORT_FILE_NAMES: Record<string, string> = {
  scenes: 'scene-list',
  characters: 'character-report',
  locations: 'location-breakdown',
  elements: 'element-breakdown',
  dood: 'day-out-of-days',
};

export interface RenderedPdf {
  filename: string;
  bytes: Uint8Array;
  pageOrigins?: Array<{ page: number; dayId: string; title: string }>;
}

/** Project logo in any embeddable format (PNG or JPEG), for page stamps. */
export const resolveProjectLogo = async (project: Project): Promise<{ bytes: Uint8Array; mimeType: string } | undefined> => {
  const resolved = await resolvePdfImageBytes(project.logo);
  if (!resolved || !/png|jpe?g/.test(resolved.mimeType)) return undefined;
  return { bytes: resolved.bytes, mimeType: resolved.mimeType };
};

const resolveLogoBytes = async (project: Project): Promise<Uint8Array | undefined> => {
  const resolved = await resolvePdfImageBytes(project.logo);
  if (!resolved || !resolved.mimeType.includes('png')) return undefined;
  return resolved.bytes;
};

const renderedPdf = (bytes: Uint8Array, filename: string): RenderedPdf => ({ bytes, filename });

const productionTitleOf = (project: Project): string => project.title || 'Untitled production';

/** Same verdict line as the rigging print view, so paper and PDF agree. */
const riggingVerdictText = (capacity: TrussCapacityVerdict): string => {
  const kg = (value: number | null): string => (value === null ? '—' : `${Number(value.toFixed(2))} kg`);
  const pct = (fraction: number | null): string => (fraction === null ? '—' : `${Math.round(fraction * 100)}%`);
  if (capacity.verdict === 'over') {
    return `OVER CAPACITY — ${pct(capacity.utilization)} of ${kg(capacity.capacityKg)}`;
  }
  if (capacity.verdict === 'within') {
    return `Within capacity — ${pct(capacity.utilization)} of ${kg(capacity.capacityKg)}`;
  }
  if (capacity.pointCount === 0) return 'No verdict — no motors or hang points recorded';
  if (capacity.unknownCapacityPointCount > 0) {
    return `No verdict — ${capacity.unknownCapacityPointCount} of ${capacity.pointCount} rigging points have no rated capacity`;
  }
  return 'No verdict — planned load unknown (truss self-weight missing)';
};

const storyboardFramesOf = async (
  setup: SceneSetup,
  omitBlank: boolean,
): Promise<Array<{ imageBytes?: Uint8Array; mimeType?: string; shotNumber?: string; caption?: string }>> => {
  const frames: Array<{ imageBytes?: Uint8Array; mimeType?: string; shotNumber?: string; caption?: string }> = [];
  for (const shot of orderedStoryboardShots(setup)) {
    const camera = setup.elements.find((element) => element.type === 'camera' && element.id === shot.cameraId);
    for (const slot of visibleStoryboardSlots(shot, camera?.type === 'camera' ? camera : undefined, omitBlank)) {
      if (omitBlank && !slot.frame?.image) continue;
      const resolved = await resolvePdfRasterBytes(slot.frame?.image);
      const caption = slot.key === START_SLOT ? shot.shotNumber : `${shot.shotNumber} · ${slot.label}`;
      frames.push({
        ...(resolved ? { imageBytes: resolved.bytes, mimeType: resolved.mimeType } : {}),
        ...(shot.shotNumber ? { shotNumber: shot.shotNumber } : {}),
        caption: caption || shot.name || '',
      });
    }
  }
  return frames;
};

const boardDaysOf = (project: Project) =>
  buildPrintableStripboardDays(project, undefined, (block) =>
    castNumbersScheduledOn([block.id], [block], {
      scriptScenes: project.scriptScenes,
      setups: project.setups,
      castAssignments: project.castAssignments,
    }),
  );

/**
 * Sections the studio previews (ExportSection) plus the schedule-board views,
 * which live in the SchedulePanel and call the same dispatcher.
 */
export type SectionPdfKind = ExportSection;
export type PacketSection = Exclude<SectionPdfKind, 'combined'>;

/**
 * Render one export-studio section to PDF without downloading it.
 */
export const renderSectionPdf = async (
  section: SectionPdfKind,
  ctx: SectionPdfContext,
): Promise<RenderedPdf> => {
  const { project, activeSetup } = ctx;
  const title = productionTitleOf(project);
  const logoPngBytes = await resolveLogoBytes(project);
  const logo = logoPngBytes ? { logoPngBytes } : {};
  const date = project.date && /^\d{4}-\d{2}-\d{2}$/.test(project.date) ? project.date : undefined;

  switch (section) {
    case 'overview':
    case 'brief':
    case 'storybeats':
    case 'bible':
    case 'interviews':
    case 'delivery': {
      const bytes = await createClientSectionPdf(section, {
        project, productionTitle: title, showPageNumbers: ctx.showPageNumbers, logoPngBytes, clientSafe: ctx.clientSafe,
      });
      const names = { overview: 'overview', brief: 'brief', storybeats: 'story-beats', bible: 'bible', interviews: 'interviews', delivery: 'delivery' };
      return renderedPdf(bytes, buildPdfFilename({ production: title, document: names[section] }));
    }
    case 'callsheets':
    case 'shootingschedule':
    case 'budgetreport':
    case 'taskreport':
    case 'locationreport':
      return renderSupplementalFolderPdf(section, {
        project, productionTitle: title, showPageNumbers: ctx.showPageNumbers, logoPngBytes,
        callSheetDayIds: ctx.callSheetDayIds ?? project.productionFolder?.callSheetDayIds,
      });
    case 'productioncover':
    case 'noteofintent':
    case 'synopsis':
    case 'treatment':
    case 'productionnotes':
      return renderWritingSection(WRITING_PRINT_SECTIONS[section], project, {
        logo: logoPngBytes, showPageNumbers: ctx.showPageNumbers, title: section === 'productioncover' ? ctx.coverTitle : undefined,
      });
    case 'floorplan':
      return renderFloorPlanSection(ctx, { title, date, logoPngBytes });
    case 'shotlist': {
      const listed = ctx.shotListAllScenes && project.setups?.length ? orderPrintScenes(project.setups, ctx.printSceneOrder) : [activeSetup];
      const bytes = await createShotListPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: title,
        subtitle: listed.length > 1 ? `All scenes (${listed.length})`
          : `Scene ${activeSetup.sceneNumber || ''} — ${activeSetup.name || ''}`.trim(),
        rows: shotListRowsFromSetups(ctx.clientSafe
          ? listed.map((setup) => ({ ...setup, shots: setup.shots.map((shot) => ({ ...shot, equipmentNotes: undefined })) }))
          : listed,
        ctx.shotListScript
          ? { marks: (project.setups ?? []).flatMap((setup) => setup.scriptMarks ?? []), lines: ctx.scriptLines }
          : undefined),
        ...(ctx.shotListBoards
          ? { storyboards: await shotListStoryboards(listed, ctx.shotListBoards.size, ctx.shotListBoards.aspectRatio) }
          : {}),
        ...logo,
      });
      return renderedPdf(bytes, buildPdfFilename({ production: title, document: 'shot-list' }));
    }
    case 'storyboard': {
      const boarded = ctx.storyboardAllScenes && project.setups?.length
        ? orderPrintScenes(project.setups, ctx.printSceneOrder) : [activeSetup];
      const frames: Awaited<ReturnType<typeof storyboardFramesOf>> = [];
      for (const setup of boarded) {
        const own = await storyboardFramesOf(setup, ctx.omitBlankStoryboardFrames ?? false);
        frames.push(...(boarded.length > 1
          ? own.map((frame) => ({ ...frame, shotNumber: `Sc ${setup.sceneNumber} · ${frame.shotNumber ?? ''}` }))
          : own));
      }
      const bytes = await createStoryboardPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: title,
        subtitle: boarded.length > 1 ? `All scenes (${boarded.length})`
          : `Scene ${activeSetup.sceneNumber || ''} — ${activeSetup.name || ''}`.trim(),
        frames,
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(bytes, buildStoryboardPdfFilename({ productionTitle: title }));
    }
    case 'linedscript': {
      const revision = currentRevisionColor(project);
      const linings = ctx.scriptLinings ?? 'lined';
      const shotMarks = (project.setups ?? []).flatMap((setup) => setup.scriptMarks ?? []).map((mark) => ({
        startLineId: mark.startLineId, endLineId: mark.endLineId, label: mark.label, color: mark.color,
        ...(mark.startOffset !== undefined ? { startOffset: mark.startOffset } : {}),
        ...(mark.endOffset !== undefined ? { endOffset: mark.endOffset } : {}),
        ...(mark.continuesNext ? { continuesNext: true } : {}),
        ...(mark.wavyStartLineId && mark.wavyEndLineId ? { wavyStartLineId: mark.wavyStartLineId, wavyEndLineId: mark.wavyEndLineId } : {}),
      }));
      // `plain` is the clean script: the whole screenplay, no linings. `lined` keeps the chosen scope.
      const render = (plain: boolean) => createLinedScriptPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: title,
        lines: (plain ? ctx.scriptLines : ctx.linedScriptLines ?? ctx.scriptLines).map((line) => ({
          id: line.id,
          type: line.type ?? '',
          text: line.text,
          ...(line.styles ? { styles: line.styles } : {}),
          ...(line.sceneNumber ? { sceneNumber: line.sceneNumber } : {}),
          ...(line.omitted ? { omitted: true } : {}),
          ...(line.dual ? { dual: true } : {}),
          ...(line.revisedIn !== undefined && line.revisedIn === revision.index && revision.index > 0 ? { revised: true } : {}),
        })),
        subtitle: `${revision.label} draft${revision.index > 0 ? ' · * marks changed lines' : ''}${plain ? ' · unlined' : ''}`,
        // Locked pages print with their locked numbers and A-pages.
        ...(project.scriptPageLock ? { pageLock: project.scriptPageLock } : {}),
        ...(project.screenplayLayout ? { layout: project.screenplayLayout } : {}),
        // The print studio shows the cover when the production asked for
        // one; the PDF carries the same cover on its own first page.
        titlePage: ctx.showScriptTitlePage === true
          ? { ...project.titlePage, enabled: true }
          : ctx.showScriptTitlePage === false ? undefined : project.titlePage,
        scriptTitle: project.scriptTitle || (ctx.showScriptTitlePage ? title : undefined),
        boldCharacters: ctx.boldScriptCharacters ?? false,
        showSceneNumbers: ctx.showSceneNumbers ?? true,
        ...(plain ? {} : { marks: shotMarks, coverage: ctx.scriptCoverage ?? 'lines' }),
        ...logo,
      });
      const filename = buildLinedScriptPdfFilename({ productionTitle: title });
      if (linings === 'lined') return renderedPdf(await render(false), filename);
      if (linings === 'plain') return renderedPdf(await render(true), filename);
      // Both: the lined script, then the clean one, in a single document.
      const merged = await PDFDocument.create();
      for (const plain of [false, true]) {
        const part = await PDFDocument.load(await render(plain));
        (await merged.copyPages(part, part.getPageIndices())).forEach((page) => merged.addPage(page));
      }
      merged.setTitle(`Screenplay - ${title}`);
      return renderedPdf(await merged.save(), filename);
    }
    case 'avscript': {
      const bytes = await createAvScriptPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: title,
        rows: ctx.avScriptRows,
        shots: ctx.allShots.map((shot) => ({ id: shot.id, shotNumber: shot.shotNumber })),
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(bytes, buildAvScriptPdfFilename({ productionTitle: title }));
    }
    case 'sides': {
      const { scenes } = sidesPdfScenesFromLines(ctx.scriptLines, {
        sceneIds: ctx.sidesSceneIds ?? undefined,
        character: ctx.sidesCharacter || undefined,
      });
      const bytes = await createSidesPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: title,
        scenes,
        autoContd: screenplayLayoutOptions(project.screenplayLayout).autoContd,
        ...(ctx.sidesCharacter ? { characterFilter: ctx.sidesCharacter } : {}),
        ...logo,
      });
      return renderedPdf(bytes, buildSidesPdfFilename({ productionTitle: title }));
    }
    case 'scriptreports': {
      const derived = deriveScriptBreakdown(ctx.scriptLines, project.characters ?? [], project.locations ?? [], screenplayLayoutOptions(project.screenplayLayout));
      const scenes = attachBreakdownItemsToScenes(derived.scenes, ctx.scriptLines, project.breakdownItems ?? []);
      // Printed page labels ("12A" once pages are locked) for both reports.
      const printedPages = pageLabels(ctx.scriptLines, project.scriptPageLock, screenplayLayoutOptions(project.screenplayLayout)).byLine;
      const characterReports = derived.characters
        .map((character) =>
          deriveCharacterReport(character.id, {
            scriptScenes: scenes,
            characters: derived.characters,
            people: project.people,
            castAssignments: project.castAssignments,
          }),
        )
        .filter((entry) => entry.scenes.length > 0);
      const dood = deriveDood({
        days: project.productionDays ?? [],
        blocks: project.scheduleBlocks ?? [],
        characters: derived.characters,
        castAssignments: project.castAssignments,
        people: project.people,
        castSources: { scriptScenes: scenes, setups: project.setups, castAssignments: project.castAssignments },
        overrides: project.doodOverrides,
        dropAfterDays: project.doodDropAfterDays,
      });
      const doodMapped = doodPdfFromDood(dood);
      const bytes = await createScriptReportsPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: title,
        scenes: scriptReportScenesFromScenes(scenes, derived.characters, project.breakdownItems ?? [], printedPages),
        characters: scriptReportCharactersFromReports(
          characterReports,
          characterScriptStats(ctx.scriptLines, derived.characters, scenes, printedPages),
        ),
        locations: scriptReportLocationsFromBreakdown(derived.locations),
        elements: scriptReportElementsFromItems(project.breakdownItems ?? [], scenes),
        doodColumns: doodMapped.columns,
        doodRows: doodMapped.rows,
        orientation: 'landscape',
        ...(ctx.scriptReportSections ? { sections: ctx.scriptReportSections } : {}),
        ...logo,
      });
      const only = Object.entries(ctx.scriptReportSections ?? {}).filter(([, on]) => on).map(([key]) => key);
      const report = only.length === 1 ? SCRIPT_REPORT_FILE_NAMES[only[0]] ?? only[0] : undefined;
      return renderedPdf(bytes, buildScriptReportsPdfFilename({ productionTitle: title, ...(report ? { report } : {}) }));
    }
    case 'equipment': {
      const scope = ctx.equipmentScope ?? 'current';
      const items = scope === 'all'
        ? deriveAllScenesEquipment(project.setups ?? [])
        : deriveSceneEquipment(activeSetup);
      const bytes = await createEquipmentManifestPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: title,
        scopeLabel: [
          scope === 'all' ? 'Master package' : `Scene ${activeSetup.sceneNumber || ''}`.trim(),
          ctx.equipmentContents === 'gear' ? 'Gear only' : ctx.equipmentContents === 'props' ? 'Props only' : '',
        ].filter(Boolean).join(' · '),
        items: equipmentManifestItemsFromEquipmentItems(filterManifest(items, ctx.equipmentContents ?? 'all')),
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(
        bytes,
        buildPdfFilename({ production: title, document: 'equipment-manifest' }),
      );
    }
    case 'dmx': {
      const lights = activeSetup.elements.filter((element): element is LightElement => element.type === 'light');
      const rows = dmxPatchRowsFromSheetRows(sortedPatchRows(findConflicts(collectFixturePatches(lights))));
      const bytes = await createDmxPatchPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: title,
        sceneName: `Scene ${activeSetup.sceneNumber}: ${activeSetup.name}`,
        rows,
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(bytes, buildDmxPatchPdfFilename({ productionTitle: title }));
    }
    case 'connections': {
      const selected = ctx.connections?.diagramIds;
      const diagrams = (project.connectionDiagrams ?? []).filter((diagram) => !selected?.length || selected.includes(diagram.id));
      const bytes = await createConnectionsPdf({
        ...projectDiagramPdfInput(project, diagrams),
        include: {
          diagrams: ctx.connections?.diagrams ?? true,
          patchLists: ctx.connections?.patchLists ?? true,
        },
        showPageNumbers: ctx.showPageNumbers,
        ...logo,
      });
      return renderedPdf(bytes, buildConnectionsPdfFilename({ productionTitle: title }));
    }
    case 'crew': {
      const people = project.people ?? [];
      const byDepartment = new Map<string, typeof people>();
      for (const person of people) {
        const bucket = person.department || 'Unassigned';
        byDepartment.set(bucket, [...(byDepartment.get(bucket) ?? []), person]);
      }
      const bytes = await createCrewSheetPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: title,
        documentKind: 'contact',
        showRates: ctx.crewShowRates,
        departments: [...byDepartment.entries()].map(([name, members]) => ({
          name,
          members: members.map((person) => ({
            name: person.displayName,
            ...(person.role ? { role: person.role } : {}),
            ...(person.phone ? { phone: person.phone } : {}),
            ...(person.email ? { email: person.email } : {}),
            ...(ctx.crewShowRates ? {
              rate: [describeRateCard(person.rateCard, project.budget?.settings.currency ?? DEFAULT_BUDGET_SETTINGS.currency), person.rate]
                .filter(Boolean).join(' — '),
            } : {}),
          })),
        })),
        cast: crewSheetCastFromContactList(people, project.characters ?? [], project.castAssignments ?? []),
        ...logo,
      });
      return renderedPdf(bytes, buildCrewSheetPdfFilename({ productionTitle: title }));
    }
    case 'power': {
      const planLights = activeSetup.elements.filter((element): element is LightElement => element.type === 'light');
      const model = buildPowerPrintModel(project, { planLights });
      const bytes = await createPowerPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: model.productionTitle,
        ...(model.sceneName ? { sceneName: model.sceneName } : {}),
        consumers: model.consumers.map((consumer) => ({ ...consumer })),
        circuits: model.circuits.map((circuit) => ({ ...circuit })),
        sources: model.sources.map((source) => ({ ...source })),
        totalKnownWatts: model.totalKnownWatts,
        unknownConsumerCount: model.unknownConsumerCount,
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(bytes, buildPowerPdfFilename({ productionTitle: title }));
    }
    case 'rigging': {
      const model = buildRiggingPrintModel(project);
      const assumptions = model.assumptions;
      const kg = (value: number | null | undefined): string =>
        value === null || value === undefined ? '—' : `${Number(value.toFixed(2))} kg`;
      const bytes = await createRiggingPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: model.productionTitle,
        runs: model.runs.map((run) => ({
          ...run,
          verdict: riggingVerdictText(run.capacity),
        })),
        unassignedHardware: [...(model.unassignedHardware ?? [])],
        assumptionsLine:
          `Hardware weights are assumptions set in the Rigging panel and stored with the project: ` +
          `clamp ${kg(assumptions.clampWeightKg)}, safety ${kg(assumptions.safetyWeightKg)}, ` +
          `cable allowance ${kg(assumptions.cableAllowanceKg)} per run.`,
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(bytes, buildRiggingPdfFilename({ productionTitle: title }));
    }
    case 'logistics': {
      const model = buildLogisticsPrintModel(project);
      const bytes = await createLogisticsPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: model.productionTitle,
        groups: model.groups.map((group) => ({ ...group })),
        unassignedItems: [...(model.unassignedItems ?? [])],
        ...(model.fleet ? { fleet: { ...model.fleet } } : {}),
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(bytes, buildLogisticsPdfFilename({ productionTitle: title }));
    }
    case 'continuity': {
      const model = buildContinuityPrintModel(project);
      const bytes = await createContinuityPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: model.productionTitle,
        ...(model.company ? { company: model.company } : {}),
        ...(model.director ? { director: model.director } : {}),
        ...(model.cinematographer ? { cinematographer: model.cinematographer } : {}),
        ...(model.scriptSupervisor ? { scriptSupervisor: model.scriptSupervisor } : {}),
        ...(model.scopeLabel ? { scopeLabel: model.scopeLabel } : {}),
        takeRows: model.takeRows.map((row) => ({ ...row })),
        checklist: model.checklist.map((row) => ({ ...row })),
        unscheduled: model.unscheduled.map((row) => ({ ...row })),
        notes: model.notes.map((note) => ({ ...note })),
        gaps: {
          notShot: model.gaps.notShot.map((row) => ({ ...row })),
          noGoodTake: model.gaps.noGoodTake.map((row) => ({ ...row })),
        },
        totals: { ...model.totals },
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(bytes, buildContinuityPdfFilename({ productionTitle: title }));
    }
    case 'camerareport': {
      const model = buildCameraReportPrintModel(project);
      const bytes = await createSetReportPdf({
        showPageNumbers: ctx.showPageNumbers,
        variant: 'camera',
        productionTitle: model.productionTitle,
        ...(model.company ? { company: model.company } : {}),
        ...(model.crewLine ? { crewLine: model.crewLine } : {}),
        ...(model.scopeLabel ? { scopeLabel: model.scopeLabel } : {}),
        report: model.report,
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(
        bytes,
        buildSetReportPdfFilename({ productionTitle: title, variant: 'camera' }),
      );
    }
    case 'soundreport': {
      const model = buildSoundReportPrintModel(project);
      const bytes = await createSetReportPdf({
        showPageNumbers: ctx.showPageNumbers,
        variant: 'sound',
        productionTitle: model.productionTitle,
        ...(model.company ? { company: model.company } : {}),
        ...(model.crewLine ? { crewLine: model.crewLine } : {}),
        ...(model.scopeLabel ? { scopeLabel: model.scopeLabel } : {}),
        report: model.report,
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(
        bytes,
        buildSetReportPdfFilename({ productionTitle: title, variant: 'sound' }),
      );
    }
    case 'dailyprogress': {
      const model = buildDailyProgressPrintModel(project);
      if (!model) throw new Error('No shooting day yet — add a day in the Schedule module first.');
      const bytes = await createDailyProgressPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: model.productionTitle,
        ...(model.company ? { company: model.company } : {}),
        ...(model.director ? { director: model.director } : {}),
        ...(model.firstAd ? { firstAd: model.firstAd } : {}),
        report: model.report,
        plannedDayMinutes: model.plannedDayMinutes,
        ...logo,
      });
      return renderedPdf(bytes, buildDailyProgressPdfFilename({ productionTitle: title }));
    }
    case 'runofshow': {
      const model = buildRunOfShowPrintModel(project);
      const bytes = await createRunOfShowPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: model.productionTitle,
        cues: runOfShowCuesFromPrintable(model.cues),
        ...(model.issues ? { issues: [...model.issues] } : {}),
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(bytes, buildRunOfShowPdfFilename({ productionTitle: title }));
    }
    case 'moodboard': {
      const boards = project.moodBoards ?? [];
      const board = boards.find((candidate) => candidate.id === ctx.moodboardId) ?? boards[0];
      if (!board) throw new Error('No mood board yet — add one in the Moodboard module first.');
      const cards = [...board.cards].sort((a, b) => a.order - b.order);
      const frames: Array<{ imageBytes?: Uint8Array; mimeType?: string; caption?: string }> = [];
      for (const card of cards) {
        const resolved = await resolvePdfRasterBytes(card.assetId);
        frames.push({
          ...(resolved ? { imageBytes: resolved.bytes, mimeType: resolved.mimeType } : {}),
          caption: card.caption || card.tags.join(', '),
        });
      }
      const bytes = await createMoodboardPdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: title,
        boardTitle: board.title,
        cards: frames,
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(bytes, buildMoodboardPdfFilename({ productionTitle: title }));
    }
    case 'stripboard':
    case 'calendar':
    case 'coverage': {
      // Schedule-board sections live in the SchedulePanel, which already
      // memoises these print models; the dispatcher re-derives them from the
      // same builders so paper and PDF agree.
      if (section === 'stripboard') {
        const days = stripboardDaysFromPrintable(boardDaysOf(project));
        const bytes = await createStripboardPdf({
          showPageNumbers: ctx.showPageNumbers,
          productionTitle: title,
          days,
          orientation: 'landscape',
          ...logo,
        });
        return renderedPdf(bytes, buildStripboardPdfFilename({ productionTitle: title }));
      }
      if (section === 'calendar') {
        const blocks = project.scheduleBlocks ?? [];
        const days = project.productionDays ?? [];
        const boardDays = boardDaysOf(project);
        const events = [...(project.productionCalendarEvents ?? [])]
          .sort((a, b) => a.startDate.localeCompare(b.startDate))
          .map((event) => ({
            title: event.title,
            startDate: event.startDate,
            endDate: event.endDate,
            category: event.category,
            status: event.status,
            ...(event.color ? { color: event.color } : {}),
          }));
        const printableDays = days.map((day) => ({
          id: day.id,
          name: day.name,
          ...(day.date ? { date: day.date } : {}),
          ...(day.crewCall ? { crewCall: day.crewCall } : {}),
          ...(day.plannedWrap ? { plannedWrap: day.plannedWrap } : {}),
          totalMinutes: deriveDaySummary(day, blocks).totalEstimatedMinutes,
          items: boardDays.find((printDay) => printDay.id === day.id)?.items.map((item) => item.label) ?? [],
        }));
        const modes = ctx.calendarViews?.length ? ctx.calendarViews : [ctx.calendarMode ?? 'list'];
        const render = (mode: NonNullable<SectionPdfContext['calendarMode']>) => createCalendarPdf({
          showPageNumbers: modes.length === 1 ? ctx.showPageNumbers : false,
          productionTitle: title,
          mode,
          includeDetails: !ctx.calendarViews && ctx.calendarIncludeDetails,
          yearMonth: mode === 'month' ? ctx.calendarMonth || defaultCalendarMonth(project.productionCalendarEvents ?? [], days, todayIso()) : undefined,
          events: calendarEventsFromPrintable(events),
          days: calendarDaysFromPrintable(printableDays),
          orientation: 'landscape',
          ...logo,
        });
        let bytes: Uint8Array;
        if (modes.length === 1) bytes = await render(modes[0]);
        else {
          const calendar = await PDFDocument.create();
          for (const mode of modes) await appendSectionPages(calendar, await render(mode));
          if (ctx.showPageNumbers !== false) await stampPacketPageNumbers(calendar);
          bytes = await calendar.save();
        }
        return renderedPdf(bytes, buildCalendarPdfFilename({ productionTitle: title }));
      }
      const rows = coverageRowsFromPrintable(buildPrintableCoverageRows(project));
      const bytes = await createCoveragePdf({
        showPageNumbers: ctx.showPageNumbers,
        productionTitle: title,
        cameras: project.coverageMatrix?.cameraIds ?? [],
        rows,
        orientation: 'landscape',
        ...logo,
      });
      return renderedPdf(bytes, buildCoveragePdfFilename({ productionTitle: title }));
    }
    case 'combined':
      throw new Error('The complete package is available as a Production Pack ZIP or through the print dialog.');
    default:
      throw new Error(`No direct PDF for section "${section}".`);
  }
};

/** Render one section and download the resulting PDF. */
export const downloadSectionPdf = async (
  section: SectionPdfKind,
  ctx: SectionPdfContext,
): Promise<string> => {
  const { bytes, filename } = await renderSectionPdf(section, ctx);
  downloadBlob(bytesToBlob(bytes, 'application/pdf'), filename);
  return filename;
};

export { renderPacketPdf, renderFolderSection, renderProductionPackPdfs, downloadProductionPackPdfZip } from './productionPacketPdf';
export type { PacketPlacements, ProductionPackPdfSection, ProductionPackResult, ProductionPackPdfZipOptions, RenderedPacketPdf } from './productionPacketPdf';
