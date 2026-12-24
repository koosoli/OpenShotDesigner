import React, { useEffect, useMemo, useRef, useState } from 'react';
import { cachedScriptBreakdown } from '../../domain/script/breakdownCache';
import { useFloorPlan } from '../../context/FloorPlanContext';
import {
  ActorElement,
  AnnotationElement,
  ArrowElement,
  BackgroundImage,
  CableElement,
  CameraElement,
  DoorElement,
  LightElement,
  MeasurementElement,
  PropElement,
  ShapeElement,
  StrokeElement,
  TextElement,
  RoadElement,
  TrackElement,
  WallElement,
  WindowElement,
} from '../../types';
import { ASPECT_RATIOS } from '../../constants/presets';
import { exportProjectToCsv, exportShotListToCsv } from '../../utils/exportShotList';
import { exportSvgAsPng } from '../../utils/exportFloorPlanPng';
import { waitForImages } from '../../utils/image';
import { ShapesLayer } from '../canvas/ShapesLayer';
import { AnnotationLayer } from '../canvas/AnnotationLayer';
import { FreehandStrokeLayer } from '../canvas/FreehandStrokeLayer';
import { ActorElementView } from '../canvas/ActorElementView';
import { CameraElementView } from '../canvas/CameraElementView';
import { LightingLayer } from '../canvas/LightingLayer';
import { PropsLayer } from '../canvas/PropsLayer';
import { CableLayer } from '../canvas/CableLayer';
import { RoadLayer } from '../canvas/RoadLayer';
import { WallLayer } from '../canvas/WallLayer';
import { StoryboardThumbLayer } from '../canvas/StoryboardThumbLayer';
import { LinedScriptPage, linedExcerpt } from '../script/LinedScriptPage';
import { TitlePageView } from '../script/TitlePageView';
import { AvScriptPrintView } from '../reports/AvScriptPrintView';
import { hasTitlePageContent } from '../../domain/script';
import { orderedStoryboardShots } from '../../utils/storyboardOrder';
import { boardedFrames, visibleStoryboardSlots } from '../../utils/storyboardFrames';
import { effectiveMovement } from '../../utils/cameraMovement';
import { exportEquipmentToCsv } from '../../utils/exportEquipmentCsv';
import {
  deriveSceneEquipment,
  deriveAllScenesEquipment,
  EQUIPMENT_CATEGORIES,
} from '../../utils/equipmentList';
import { Shot } from '../../types';
import {
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Minus,
  Plus,
  Printer,
  Sparkles,
  X,
} from 'lucide-react';
import type { DisplaySettings } from '../../context/FloorPlanContext';
import { selectPrintablePlanElements } from '../../domain/plan';
import { blueprintViewport } from '../../domain/printing/blueprintViewport';
import { describeSceneUsage, isMasterEquipmentItem } from '../../domain/equipment';
import { MoodboardPrintView } from '../reports/MoodboardPrintView';
import { ContactListPrintView } from '../reports/ContactListPrintView';
import { ScriptReportsPrintView } from '../reports/ScriptReportsPrintView';
import { DmxPatchPrintView } from '../reports/DmxPatchPrintView';
import { collectFixturePatches, findConflicts, sortedPatchRows } from '../../utils/dmxPatch';
import { deriveCharacterReport, deriveDood } from '../../domain/reports';
import { ScriptSidesPrintView } from '../reports/ScriptSidesPrintView';
import { PowerPrintView, buildPowerPrintModel } from '../reports/PowerPrintView';
import { RiggingPrintView, buildRiggingPrintModel } from '../reports/RiggingPrintView';
import { LogisticsPrintView, buildLogisticsPrintModel } from '../reports/LogisticsPrintView';
import { ContinuityPrintView, buildContinuityPrintModel } from '../reports/ContinuityPrintView';
import {
  CameraReportPrintView,
  SoundReportPrintView,
  buildCameraReportPrintModel,
  buildSoundReportPrintModel,
} from '../reports/SetReportsPrintView';
import {
  DailyProgressPrintView,
  buildDailyProgressPrintModel,
} from '../reports/DailyProgressPrintView';
import { RunOfShowPrintView, buildRunOfShowPrintModel } from '../reports/RunOfShowPrintView';
import { ConnectionsPrintView, buildConnectionsPrintModel } from '../reports/ConnectionsPrintView';
import { useFixtureCatalog } from '../inspector/useFixtureCatalog';
import { useMoodboardImageSrcs } from '../moodboard/moodboardAssets';
import { buildScriptSides, sidesCharacterOptions, splitScenes } from '../../domain/script';
import { attachBreakdownItemsToScenes, autoContdCueIds, screenplayLayoutOptions } from '../../domain/script';
import { ProjectImage } from '../common/ProjectImage';
import { useImageRefSrcs } from '../../utils/assetImages';
import { keyFrameFit, keyFrameImage } from '../../utils/storyboardFrames';
import { currentRevisionColor } from '../../domain/script/revisionColors';
import { pageLabels } from '../../domain/script/pageLock';
import { useCoverageView } from '../../utils/coveragePref';
import { SHOT_LIST_BOARD_SIZES, readShotListBoardSize, readShotListBoardsShown, writeUiPref } from '../../utils/uiPrefs';
import type { ShotListBoardSize } from '../../utils/uiPrefs';

/** Printed board width (px) per shot-list size. */
const PRINT_BOARD_WIDTH: Record<ShotListBoardSize, number> = { S: 48, M: 84, L: 144, XL: 220 };
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { useDialogs } from '../dialog/DialogProvider';
import { downloadProductionPackPdfZip, renderPacketPdf, renderFolderSection, type SectionPdfContext, type FloorPlanSceneSource, type PacketSection } from '../../utils/pdf/exportStudio';
import { bytesToBlob, downloadBlob } from '../../utils/download';
import { printPdfBytes } from '../../utils/printPdf';
import { ProductionWriting } from '../workspace/ProductionWriting';
import { PrintPacketOrder, printSectionLabels } from './PrintPacketOrder';
import { moveArrangedSection } from '../../domain/printing/pageArrangement';
import { PrintPageLayout } from './PrintPageLayout';
import { DeclutterMenu } from './DeclutterMenu';
import { PrintSectionSettings, type PrintSettings } from './PrintSectionSettings';
import { useProductionFolder } from './useProductionFolder';
import { usePersistentUiState } from '../../utils/usePersistentUiState';
import { useSceneView } from '../canvas/useSceneView';
import { WRITING_PRINT_SECTIONS, type WritingKind } from '../../domain/productionWriting/document';
import { floorPlanSceneSetups, orderPrintScenes, type FolderPrintOptions } from '../../domain/printing/productionFolder';
import { updatePrintPageLayout, type PrintPageLayoutOverride } from '../../domain/printing/pageLayout';
import { PrintSectionSourceButton } from './PrintSectionSourceButton';
import { CallSheetPrintSettings } from './CallSheetPrintSettings';
import { filterManifest } from '../../domain/equipment/manifestFilter';
import { defaultCalendarMonth } from '../../domain/scheduling/monthGrid';
import { todayIso } from '../../domain/scheduling/calendarDate';
import { PrintSectionTabs } from './PrintSectionTabs';
import { Scene3DPrintPage } from './Scene3DPrint';
import { readScene3DPrintSnapshot } from '../../utils/scene3DPrintSnapshot';
import { formatDocumentDate } from '../../domain/documentFormat';

export const PrintableShotPlan: React.FC = () => {
  const { project, activeSetup: contextSetup, scriptLines, allScriptMarks, allShots, avScriptRows, displaySettings } = useFloorPlan();
  const { isExportModalOpen, closeExportModal, exportSection, setExportSection, exportPreset, openExportModal } = useWorkspaceUI();
  const { notice } = useDialogs();
  // While several scenes are printed one after another the studio shows each in turn.
  const [capturedSetupId, setCapturedSetupId] = useState<string | null>(null);
  const activeSetup = (capturedSetupId && project.setups?.find((setup) => setup.id === capturedSetupId)) || contextSetup;
  // The power sheet reads the same two things the power panel does: the lights
  // standing on the plan, and the live fixture catalogue that gives them a
  // rated draw.
  const fixtureCatalog = useFixtureCatalog();
  const powerPlanLights = useMemo(
    () => activeSetup.elements.filter((element): element is LightElement => element.type === 'light'),
    [activeSetup.elements],
  );
  const [pngScale, setPngScale] = useState<2 | 3>(2);
  const [defaultShowStoryboards, setDefaultShowStoryboards] = useState(false);
  // Board size follows the shot list's S/M/L/XL, and changing it here changes it there.
  const [defaultBoardSize, setDefaultBoardSize] = useState<ShotListBoardSize>(readShotListBoardSize);
  const { folder, presetFolder, updateFolder, addDocuments } = useProductionFolder();
  const [shotScript, setShotScript] = usePersistentUiState(`print.shotScript.${project.id}`, false);
  const sceneView = useSceneView(project.id + ':' + contextSetup.id);
  const settings: PrintSettings = {
    calendar: folder.options?.calendar ?? { views: ['list'] },
    floorplan: folder.options?.floorplan ?? { blueprint: true, scene3d: sceneView.includeInPrint },
    linedscript: folder.options?.linedscript ?? { scope: allScriptMarks.length ? 'lined' : 'full', titlePage: project.titlePage?.enabled ?? false, bold: false, sceneNumbers: true },
    equipment: folder.options?.equipment ?? { scope: 'current', contents: 'all' },
    storyboard: folder.options?.storyboard ?? { omitBlank: displaySettings.hideBlankStoryboardWaypoints ?? false },
    shotlist: folder.options?.shotlist ?? { thumbnails: defaultShowStoryboards, thumbnailSize: defaultBoardSize },
    connections: folder.options?.connections ?? { diagrams: true, patchLists: true },
    sceneOrder: folder.options?.sceneOrder ?? [],
  };
  const changeSettings = (patch: FolderPrintOptions) =>
    updateFolder((current) => ({ ...current, options: { ...current.options, ...patch } }), 'Change print section settings');
  const { thumbnails: showStoryboards, thumbnailSize: boardSize } = settings.shotlist;
  const setBoardSize = (size: ShotListBoardSize) => {
    changeSettings({ shotlist: { ...settings.shotlist, thumbnailSize: size } });
    writeUiPref('shotlist_board_size', size);
  };
  const monthInPrint = settings.calendar.month || defaultCalendarMonth(project.productionCalendarEvents ?? [], project.productionDays ?? [], todayIso());
  const writingKind = WRITING_PRINT_SECTIONS[exportSection as keyof typeof WRITING_PRINT_SECTIONS] as WritingKind | undefined;
  const folderMode = exportSection === 'combined';
  const sections = folderMode ? folder.sections : [exportSection];
  const hasDetail = !folderMode && !writingKind && !['overview', 'brief', 'storybeats', 'bible', 'interviews', 'delivery', 'calendar', 'callsheets', 'shootingschedule', 'locationreport', 'budgetreport', 'taskreport'].includes(exportSection);
  const includes = (section: PacketSection) => sections.includes(section);
  const { scope: scriptScope, bold: boldScriptCharacters, sceneNumbers: showSceneNumbers, titlePage: showScriptTitlePage } = settings.linedscript;
  const { scope: equipmentScope, contents: equipmentContents } = settings.equipment;
  const { omitBlank: omitBlankWaypoints } = settings.storyboard;
  const [exportViewMode, setExportViewMode] = useState<'full' | 'canvas'>('canvas');
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [customOverrides, setCustomOverrides] = useState<Partial<DisplaySettings>>({});
  // Zoom/pan viewport over the floor plan: z scales the printed region around the
  // scene center, panX/panY shift it in scene units so the user can choose exactly
  // which portion of the canvas gets printed (and exported as PNG).
  const [floorPlanZoom, setFloorPlanZoom] = useState<{ z: number; panX: number; panY: number }>({
    z: 1,
    panX: 0,
    panY: 0,
  });
  // Zoom shown only while several pages are being captured. Kept apart from the studio's own
  // zoom so capturing never changes the preview revision (which would restart the preview).
  const [captureZoom, setCaptureZoom] = useState<{ z: number; panX: number; panY: number } | null>(null);
  // One multi-page capture at a time: previews and exports share the single on-screen drawing.
  const captureLock = useRef<Promise<void>>(Promise.resolve());
  const floorPlanSvgRef = useRef<SVGSVGElement>(null);
  // The dialog panel, so the focus trap below knows what counts as "inside".
  const dialogRef = useRef<HTMLDivElement>(null);

  // Mood-board export: which board to print (defaults to the first).
  const moodBoards = React.useMemo(() => project.moodBoards ?? [], [project.moodBoards]);
  const [exportBoardId, setExportBoardId] = useState<string | null>(null);
  const exportBoard = moodBoards.find((b) => b.id === exportBoardId) ?? moodBoards[0] ?? null;
  const exportCards = React.useMemo(
    () => (exportBoard ? [...exportBoard.cards].sort((a, b) => a.order - b.order) : []),
    [exportBoard]
  );
  const exportImageSrcs = useMoodboardImageSrcs(exportCards);

  // Script sides: which scenes, in which order, optionally for one character.
  const sceneChunks = React.useMemo(
    () => splitScenes(scriptLines).filter((chunk) => chunk.lines[0]?.type === 'scene'),
    [scriptLines],
  );
  const [sidesSceneIds, setSidesSceneIds] = useState<string[] | null>(null);
  const [sidesCharacter, setSidesCharacter] = useState('');
  const [sidesDayId, setSidesDayId] = useState('');
  const sidesCharacters = React.useMemo(() => sidesCharacterOptions(scriptLines), [scriptLines]);
  const sides = React.useMemo(
    () => buildScriptSides(scriptLines, { sceneIds: sidesSceneIds ?? undefined, character: sidesCharacter || undefined }),
    [scriptLines, sidesSceneIds, sidesCharacter],
  );
  /* The complete package prints the same board and coverage grid the Schedule
     tab does — same domain builders, so the two can never disagree. */
  const sidesDay = (project.productionDays ?? []).find((day) => day.id === sidesDayId);
  const applySidesDay = (dayId: string) => {
    setSidesDayId(dayId);
    const day = (project.productionDays ?? []).find((candidate) => candidate.id === dayId);
    if (!day) {
      setSidesSceneIds(null);
      return;
    }
    const blocks = project.scheduleBlocks ?? [];
    const sceneIds = day.scheduleBlockIds
      .map((blockId) => blocks.find((block) => block.id === blockId))
      .flatMap((block) => (block?.kind === 'scene' ? [block.scriptSceneId] : []));
    setSidesSceneIds(sceneIds);
  };
  const crewCharacters = React.useMemo(
    () => cachedScriptBreakdown(scriptLines, project.characters, project.locations).characters,
    [scriptLines, project.characters, project.locations],
  );
  const [crewShowRates, setCrewShowRates] = useState(false);

  // Script reports (scene list / characters / locations / DOOD) and the DMX
  // patch sheet are derived here so the print document stays a pure view.
  const [reportSections, setReportSections] = useState({ scenes: true, characters: true, locations: true, elements: true, dood: true });
  // Scenes come out of the script with `breakdownItemIds` empty — the script
  // does not know about elements — so resolve the tagged ones onto them here
  // rather than storing that link a second time (rule 37).
  const reportBreakdown = React.useMemo(() => {
    const derived = cachedScriptBreakdown(scriptLines, project.characters, project.locations, project.screenplayLayout);
    return {
      ...derived,
      scenes: attachBreakdownItemsToScenes(derived.scenes, scriptLines, project.breakdownItems ?? []),
    };
  }, [scriptLines, project.characters, project.locations, project.breakdownItems, project.screenplayLayout]);
  const reportCharacterEntries = React.useMemo(
    () => reportBreakdown.characters
      .map((character) => deriveCharacterReport(character.id, {
        scriptScenes: reportBreakdown.scenes,
        characters: reportBreakdown.characters,
        people: project.people,
        castAssignments: project.castAssignments,
      }))
      .filter((entry) => entry.scenes.length > 0)
      .sort((a, b) => b.scenes.length - a.scenes.length),
    [reportBreakdown, project.people, project.castAssignments],
  );
  const reportDood = React.useMemo(() => {
    return deriveDood({
      days: project.productionDays ?? [],
      blocks: project.scheduleBlocks ?? [],
      characters: reportBreakdown.characters,
      castAssignments: project.castAssignments,
      people: project.people,
      castSources: { scriptScenes: reportBreakdown.scenes, setups: project.setups, castAssignments: project.castAssignments },
      overrides: project.doodOverrides,
      dropAfterDays: project.doodDropAfterDays,
    });
  }, [reportBreakdown, project.productionDays, project.scheduleBlocks, project.castAssignments, project.people, project.setups, project.doodOverrides, project.doodDropAfterDays]);
  const dmxRows = React.useMemo(
    () => sortedPatchRows(findConflicts(collectFixturePatches(
      activeSetup.elements.filter((element): element is LightElement => element.type === 'light'),
    ))),
    [activeSetup.elements],
  );

  /**
   * The daily progress report needs a shooting day; a project that has not
   * scheduled one yet gets a null model and the section explains itself,
   * rather than the sheet rendering with every figure blank.
   */
  const dailyProgressModel = React.useMemo(
    () => buildDailyProgressPrintModel(project),
    [project],
  );

  // When the export opens, default the storyboard toggle ON if any shot has a
  // storyboard attached (still fully toggleable off/on by the user).
  useEffect(() => {
    if (isExportModalOpen) {
      // Follow the shot list: shown there means shown here.
      const chosen = readShotListBoardsShown();
      const hasBoards = activeSetup.shots.some((s) => !!keyFrameImage(s));
      setDefaultShowStoryboards(chosen === 'auto' ? hasBoards : chosen === 'on' && hasBoards);
      setDefaultBoardSize(readShotListBoardSize());
      setFloorPlanZoom({ z: 1, panX: 0, panY: 0 });
    }
  }, [isExportModalOpen, activeSetup]);

  // Close export modal on Escape key press
  useEffect(() => {
    if (!isExportModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeExportModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExportModalOpen, closeExportModal]);

  // Focus management for the export dialog. Without it the keyboard focus stays
  // on whatever was behind the overlay, so Tab walks the page the user can no
  // longer see. On open we remember the trigger, move focus into the dialog and
  // keep Tab / Shift+Tab cycling inside it; on close we hand focus back so the
  // keyboard user resumes exactly where they left off.
  useEffect(() => {
    if (!isExportModalOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // Recomputed on every Tab rather than cached, because the dialog's toolbar
    // and body change completely whenever the user picks another export section.
    const getFocusable = () =>
      Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((node) => node.offsetParent !== null);

    // Focus the panel itself rather than its first control: the toolbar is long,
    // and landing on the container lets a screen reader announce the heading first.
    dialog.focus();

    const handleTabKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || dialog.querySelector('dialog[open]')) return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        // Nothing to move to, but focus must still not escape the dialog.
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (!active || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    // Capture phase so the trap wins over anything the dialog body listens for.
    document.addEventListener('keydown', handleTabKey, true);
    return () => {
      document.removeEventListener('keydown', handleTabKey, true);
      previouslyFocused?.focus();
    };
  }, [isExportModalOpen]);

  // Derived effective display settings for the blueprint export
  const eff = React.useMemo(() => {
    if (exportViewMode === 'full') {
      return {
        showFovCones: true,
        showLightBeams: true,
        showLabels: true,
        showActorLabels: true,
        showCameraLabels: true,
        showPropLabels: true,
        showTrackLabels: true,
        showLightLabels: true,
        showLightNameLabels: true,
        showLightRoleLabels: true,
        showLightKelvinLabels: true,
        showLightIntensityLabels: true,
        showMeasurementLabels: true,
        showDoorWindowLabels: true,
        showShotSizeInScript: true,
        showShotSizeOnCamera: true,
        showShotLensOnCamera: true,
        showShotAngleOnCamera: true,
        showShotNumberOnCamera: true,
        showWaypoints: true,
        showWaypointCues: true,
        showStoryboardThumbs: true,
        showGrid: true,
        labelOpacity: 1,
        labelCategoryOpacity: {
          cameras: 1,
          actors: 1,
          lights: 1,
          props: 1,
          tracks: 1,
          doorWindows: 1,
          measurements: 1,
        },
        categoryOpacity: {
          cameras: 1,
          actors: 1,
          lights: 1,
          props: 1,
          walls: 1,
          tracks: 1,
          storyboards: 1,
          measurements: 1,
        },
        ...customOverrides,
      };
    } else {
      // 'canvas' mode: mirrors current active workspace canvas toggles
      return {
        showFovCones: displaySettings.showFovCones !== false,
        showLightBeams: displaySettings.showLightBeams !== false,
        showLabels: displaySettings.showLabels !== false,
        showActorLabels: displaySettings.showActorLabels !== false,
        showCameraLabels: displaySettings.showCameraLabels !== false,
        showPropLabels: displaySettings.showPropLabels !== false,
        showTrackLabels: displaySettings.showTrackLabels !== false,
        showLightLabels: displaySettings.showLightLabels !== false,
        showLightNameLabels: displaySettings.showLightNameLabels !== false,
        showLightRoleLabels: displaySettings.showLightRoleLabels !== false,
        showLightKelvinLabels: displaySettings.showLightKelvinLabels === true,
        showLightIntensityLabels: displaySettings.showLightIntensityLabels === true,
        showMeasurementLabels: displaySettings.showMeasurementLabels !== false,
        showDoorWindowLabels: displaySettings.showDoorWindowLabels !== false,
        showShotSizeInScript: displaySettings.showShotSizeInScript !== false,
        showShotSizeOnCamera: displaySettings.showShotSizeOnCamera === true,
        showShotLensOnCamera: displaySettings.showShotLensOnCamera === true,
        showShotAngleOnCamera: displaySettings.showShotAngleOnCamera === true,
        showShotNumberOnCamera: displaySettings.showShotNumberOnCamera !== false,
        showWaypoints: displaySettings.showWaypoints !== false,
        showWaypointCues: displaySettings.showWaypointCues === true,
        showStoryboardThumbs: displaySettings.showStoryboardThumbs !== false,
        // The canvas draws the grid when either the display setting or the scene's own grid is on.
        showGrid: displaySettings.showGrid === true || contextSetup.gridSettings?.showGrid === true,
        fovConeOpacity: displaySettings.fovConeOpacity ?? 1,
        labelOpacity: displaySettings.labelOpacity ?? 1,
        labelCategoryOpacity: displaySettings.labelCategoryOpacity || {
          cameras: 1,
          actors: 1,
          lights: 1,
          props: 1,
          tracks: 1,
          doorWindows: 1,
          measurements: 1,
        },
        categoryOpacity: displaySettings.categoryOpacity || {
          cameras: 1,
          actors: 1,
          lights: 1,
          props: 1,
          walls: 1,
          tracks: 1,
          storyboards: 1,
          measurements: 1,
        },
        ...customOverrides,
      };
    }
  }, [exportViewMode, displaySettings, contextSetup.gridSettings?.showGrid, customOverrides]);

  const effectiveDisplaySettings: DisplaySettings = React.useMemo(() => {
    return {
      ...displaySettings,
      showFovCones: eff.showFovCones,
      showLightBeams: eff.showLightBeams,
      showLabels: eff.showLabels,
      showActorLabels: eff.showActorLabels,
      showCameraLabels: eff.showCameraLabels,
      showPropLabels: eff.showPropLabels,
      showTrackLabels: eff.showTrackLabels,
      showLightLabels: eff.showLightLabels,
      showLightNameLabels: eff.showLightNameLabels,
      showLightRoleLabels: eff.showLightRoleLabels,
      showLightKelvinLabels: eff.showLightKelvinLabels,
      showLightIntensityLabels: eff.showLightIntensityLabels,
      showMeasurementLabels: eff.showMeasurementLabels,
      showDoorWindowLabels: eff.showDoorWindowLabels,
      showShotSizeInScript: eff.showShotSizeInScript,
      showShotSizeOnCamera: eff.showShotSizeOnCamera,
      showShotLensOnCamera: eff.showShotLensOnCamera,
      showShotAngleOnCamera: eff.showShotAngleOnCamera,
      showShotNumberOnCamera: eff.showShotNumberOnCamera,
      showWaypoints: eff.showWaypoints,
      showWaypointCues: eff.showWaypointCues,
      showStoryboardThumbs: eff.showStoryboardThumbs,
      showGrid: eff.showGrid,
      fovConeOpacity: eff.fovConeOpacity ?? displaySettings.fovConeOpacity ?? 1.0,
      labelOpacity: eff.labelOpacity ?? displaySettings.labelOpacity ?? 1.0,
      labelCategoryOpacity: eff.labelCategoryOpacity ?? displaySettings.labelCategoryOpacity,
      categoryOpacity: eff.categoryOpacity ?? displaySettings.categoryOpacity,
    };
  }, [displaySettings, eff]);

  const toggleOverride = (key: keyof DisplaySettings, defaultVal: boolean) => {
    setCustomOverrides((prev) => {
      const current = key in prev ? !!prev[key] : eff[key] ?? defaultVal;
      return { ...prev, [key]: !current };
    });
  };

  const exportEquipmentItems = React.useMemo(
    () =>
      filterManifest(equipmentScope === 'all'
        ? deriveAllScenesEquipment(project.setups || [activeSetup])
        : deriveSceneEquipment(activeSetup), equipmentContents),
    [equipmentContents, equipmentScope, project.setups, activeSetup]
  );

  // Above the early return: hooks must run in the same order on every render,
  // and this one sat after it. Reference plates live in the asset store, so the
  // printed blueprint has to resolve them like everything else — without this
  // the export lost its reference plate silently, which is the worst way for a
  // printed plan to be wrong.
  const backgroundSrcs = useImageRefSrcs(
    (activeSetup.backgroundImages ?? []).filter((img) => img.visible).map((img) => img.url),
  );

  const coverage = useCoverageView();
  const previewRevision = useMemo(() => ({
    project, activeSetup: contextSetup, scriptLines, sceneView, floorPlanZoom, showStoryboards, boardSize, exportViewMode,
    customOverrides, exportBoardId, sidesSceneIds, sidesCharacter, reportSections, crewShowRates, exportPreset, presetFolder, shotScript, coverage,
  }), [project, contextSetup, scriptLines, sceneView, floorPlanZoom, showStoryboards, boardSize, exportViewMode,
    customOverrides, exportBoardId, sidesSceneIds, sidesCharacter, reportSections, crewShowRates, exportPreset, presetFolder, shotScript, coverage]);
  const [detailSection, setDetailSection] = useState<PacketSection>();
  if (!isExportModalOpen) return null;

  const printableElements = selectPrintablePlanElements(activeSetup.elements, activeSetup.layers);
  const cameras = printableElements.filter((e) => e.type === 'camera') as CameraElement[];
  const lights = printableElements.filter((e) => e.type === 'light') as LightElement[];
  const actors = printableElements.filter((e) => e.type === 'actor') as ActorElement[];
  const walls = printableElements.filter((e) => e.type === 'wall') as WallElement[];
  const doors = printableElements.filter((e) => e.type === 'door') as DoorElement[];
  const windows = printableElements.filter((e) => e.type === 'window') as WindowElement[];
  const props = printableElements.filter((e) => e.type === 'prop') as PropElement[];
  const tracks = printableElements.filter((e) => e.type === 'track') as TrackElement[];
  const roads = printableElements.filter((e) => e.type === 'road') as RoadElement[];
  const measurements = printableElements.filter((e) => e.type === 'measurement') as MeasurementElement[];
  const texts = printableElements.filter((e) => e.type === 'text') as TextElement[];
  const arrows = printableElements.filter((e) => e.type === 'arrow') as ArrowElement[];
  const cables = printableElements.filter((e) => e.type === 'cable') as CableElement[];
  const shapes = printableElements.filter((e) => e.type === 'shape') as ShapeElement[];
  const strokes = printableElements.filter((e) => e.type === 'stroke') as StrokeElement[];
  const annotations = printableElements.filter((e) => e.type === 'annotation') as AnnotationElement[];
  const backgroundImages = (activeSetup.backgroundImages || []).filter((i) => i.visible) as BackgroundImage[];
  const sceneAspectRatio =
    ASPECT_RATIOS.find((a) => a.value === (activeSetup.aspectRatio || '16:9'))?.ratio || 16 / 9;

  const listedShotSetups = settings.shotlist.allScenes && project.setups?.length ? orderPrintScenes(project.setups, settings.sceneOrder) : [activeSetup];

  const getShotForCamera = (camera: CameraElement): Shot | null => {
    if (camera.associatedShotId) {
      const assoc = activeSetup.shots.find((s) => s.id === camera.associatedShotId);
      if (assoc) return assoc;
    }
    return activeSetup.shots.find((s) => s.cameraId === camera.id) || null;
  };

  const storyboardThumbs = cameras
    .map((c) => ({ camera: c, shot: getShotForCamera(c) }))
    .filter(
      (item): item is { camera: CameraElement; shot: Shot } =>
        !!item.shot && boardedFrames(item.shot, item.camera).length > 0
    );

  // Default export scope: only the screenplay the user actually lined.
  const printedScriptLines =
    scriptScope === 'full' ? scriptLines : linedExcerpt(scriptLines, allScriptMarks);

  const handleExportPng = () => {
    if (floorPlanSvgRef.current) {
      exportSvgAsPng(floorPlanSvgRef.current, {
        scale: pngScale,
        logo: project.logo,
        fileName: `FloorPlan_Scene_${activeSetup.sceneNumber || '1'}_${activeSetup.name.replace(/[^a-zA-Z0-9]/g, '_')}.png`,
        title: project.title,
        subtitle: `SCENE ${activeSetup.sceneNumber}: ${activeSetup.name}`,
        meta: [
          `DATE: ${project.date || new Intl.DateTimeFormat('en-CA').format(new Date())}`,
          `DIR: ${project.director || '—'}`,
          `DP: ${project.cinematographer || '—'}`,
          `${activeSetup.location} (${activeSetup.timeOfDay})`,
        ],
      });
    }
  };

  const pdfContext = async (needsFloorPlan = includes('floorplan')): Promise<SectionPdfContext> => {
    let multiScene: Pick<SectionPdfContext, 'floorPlanScenes' | 'floorPlanScenesDone'> = {};
    const pickedScenes = needsFloorPlan ? floorPlanSceneSetups(project.setups ?? [], settings.floorplan.sceneIds, settings.sceneOrder) : [];
    const portions = needsFloorPlan ? settings.floorplan.views ?? [] : [];
    const printedScenes = pickedScenes.length > 0 ? pickedScenes : [contextSetup];
    const pageCount = printedScenes.length * Math.max(1, portions.length);
    if (needsFloorPlan && (pageCount > 1 || printedScenes[0].id !== contextSetup.id)) {
      const savedZoom = floorPlanZoom;
      let releaseCapture: (() => void) | null = null; // this render's turn on the shared drawing
      const sceneSources: FloorPlanSceneSource[] = printedScenes.flatMap((setup) =>
        (portions.length ? portions : [undefined]).map((portion, portionIndex): FloorPlanSceneSource => ({
          setup,
          ...(portion?.name ? { label: portion.name } : {}),
          prepare: async () => {
            if (!releaseCapture) {
              const previous = captureLock.current;
              let release!: () => void;
              captureLock.current = new Promise<void>((resolve) => { release = resolve; });
              releaseCapture = release;
              await previous;
            }
            const isOwn = setup.id === contextSetup.id;
            setCapturedSetupId(isOwn ? null : setup.id);
            // A saved portion sets the zoom and pan; otherwise the studio's own scene keeps
            // the live view and other scenes print whole.
            const zoom = portion ? { z: portion.z, panX: portion.panX, panY: portion.panY }
              : isOwn ? savedZoom : { z: 1, panX: 0, panY: 0 };
            setCaptureZoom(zoom);
            await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 120)));
            // Never capture the previous scene: wait until the drawing on screen is this scene's.
            for (let wait = 0; wait < 60 && floorPlanSvgRef.current?.getAttribute('data-setup-id') !== setup.id; wait += 1) {
              await new Promise<void>((resolve) => setTimeout(resolve, 50));
            }
            if (floorPlanSvgRef.current?.getAttribute('data-setup-id') !== setup.id) {
              throw new Error(`Scene "${setup.name}" did not finish drawing. Try again.`);
            }
            const svg = floorPlanSvgRef.current;
            if (svg && settings.floorplan.blueprint) await waitForImages(svg);
            return {
              svg, customViewport: zoom.z > 1,
              // The 3D page belongs to the scene once, not to every portion of it.
              ...(settings.floorplan.scene3d && portionIndex === 0 ? { scene3dSnapshot: await readScene3DPrintSnapshot(setup.id) } : {}),
            };
          },
        })));
      multiScene = {
        floorPlanScenes: sceneSources,
        floorPlanScenesDone: () => {
          setCapturedSetupId(null); setCaptureZoom(null);
          releaseCapture?.(); releaseCapture = null;
        },
      };
    }
    const scene3dSnapshot = needsFloorPlan && settings.floorplan.scene3d && !multiScene.floorPlanScenes ? await readScene3DPrintSnapshot() : undefined;
    if (floorPlanSvgRef.current && needsFloorPlan && settings.floorplan.blueprint && !multiScene.floorPlanScenes) await waitForImages(floorPlanSvgRef.current);
    return {
      ...multiScene,
      project: exportPreset ? { ...project, productionFolder: folder } : project,
      activeSetup, scriptLines, avScriptRows, allShots,
      ...(exportPreset === 'client-plan' ? { clientSafe: true, storyboardAllScenes: true } : {}),
      shotListScript: shotScript,
      callSheetDayIds: folder.callSheetDayIds,
      linedScriptLines: printedScriptLines,
      boldScriptCharacters, showSceneNumbers, showScriptTitlePage, sidesSceneIds, sidesCharacter: sidesCharacter || undefined,
      equipmentScope, equipmentContents, calendarViews: settings.calendar.views, calendarMonth: monthInPrint,
      moodboardId: exportBoardId, floorPlanSvg: floorPlanSvgRef.current, scene3dSnapshot, includeBlueprint: settings.floorplan.blueprint,
      blueprintFormat: settings.floorplan.format, blueprintHasCustomViewport: floorPlanZoom.z > 1,
      omitBlankStoryboardFrames: omitBlankWaypoints,
      connections: settings.connections,
      shotListAllScenes: settings.shotlist.allScenes === true,
      scriptLinings: settings.linedscript.linings ?? 'lined',
      scriptCoverage: coverage,
      printSceneOrder: settings.sceneOrder,
      ...(showStoryboards ? { shotListBoards: { size: boardSize, aspectRatio: sceneAspectRatio } } : {}),
      scriptReportSections: reportSections, crewShowRates,
    };
  };

  const getPreview = async (section: string) => (await renderFolderSection(section, {
    ...await pdfContext(section === 'floorplan'),
    showPageNumbers: folderMode ? false : undefined,
    coverTitle: folderMode ? folder.presentation?.title : undefined,
  })).bytes;
  const getFolderPdf = async () => renderPacketPdf(sections, await pdfContext(), folder.placements, folder.presentation ?? {});
  const changePageLayout = (section: string, page: number, layout: PrintPageLayoutOverride) => {
    updateFolder((current) => ({
      ...current, pageLayouts: updatePrintPageLayout(current.pageLayouts, section, page, layout),
    }), 'Format print page');
  };
  const sectionSettings = (section: string) => <>
    <PrintSectionSourceButton section={section} />
    {section === 'callsheets' && <CallSheetPrintSettings days={project.productionDays ?? []} selected={folder.callSheetDayIds}
      onChange={(callSheetDayIds) => updateFolder((current) => ({ ...current, callSheetDayIds }), 'Select call sheet days')} />}
    <PrintSectionSettings section={section} options={settings} calendarMonth={monthInPrint} onChange={changeSettings}
      folderMode={folderMode} liveSceneView={sceneView} onThumbnailSize={setBoardSize}
      connectionDiagrams={project.connectionDiagrams} scenes={project.setups} activeSceneId={contextSetup.id}
      onSceneOrder={(sceneOrder) => changeSettings({ sceneOrder })}
      shotScript={shotScript} onShotScript={setShotScript}
      liveBlueprintView={floorPlanZoom} onShowBlueprintView={setFloorPlanZoom} />
    {section === 'crew' && <fieldset className="rounded-lg border border-line bg-surface-muted p-3 text-xs">
      <legend className="px-1 text-sm font-semibold">Section settings</legend>
      <label className="flex items-center gap-1.5"><input type="checkbox" checked={crewShowRates}
        onChange={(event) => setCrewShowRates(event.target.checked)} /> Include rates (producer copy)</label>
    </fieldset>}
  </>;

  const handlePdf = async (print: boolean, selection = sections) => {
    setIsDownloadingPdf(true);
    try {
      const { bytes, filename } = folderMode && selection === sections
        ? await getFolderPdf()
        : await renderPacketPdf(selection, await pdfContext(selection.includes('floorplan')), folderMode ? folder.placements : undefined);
      if (print) printPdfBytes(bytes);
      else downloadBlob(bytesToBlob(bytes, 'application/pdf'), filename);
    } catch (error) {
      await notice({
        title: print ? 'Print is not ready' : 'PDF export failed',
        message: error instanceof Error ? error.message : 'The PDF could not be created.',
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleDownloadProductionPack = async () => {
    setIsDownloadingPdf(true);
    try {
      const { failures } = await downloadProductionPackPdfZip(await pdfContext(), { sections, placements: folderMode ? folder.placements : undefined });
      // A partial pack must announce itself. Silence here means the producer
      // hands out an archive believing it is complete, and finds the gap on
      // the day. The ZIP still downloaded — this is the receipt, not an error.
      if (failures.length > 0) {
        await notice({
          title: 'Production Pack is incomplete',
          message: [
            `The archive downloaded, but ${failures.length} document${failures.length === 1 ? '' : 's'} could not be created:`,
            '',
            ...failures.map((failure) => `• ${failure.section} — ${failure.reason}`),
            '',
            'Everything else is in the ZIP. Export the missing sections individually to see the full error.',
          ].join('\n'),
        });
      }
    } catch (error) {
      await notice({
        title: 'Production Pack export failed',
        message: error instanceof Error ? error.message : 'The Production Pack could not be created.',
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const { fullMinX, fullMinY, fullWidth, fullHeight, viewportWidth, viewportHeight, viewBoxMinX, viewBoxMinY } = blueprintViewport({
    elements: activeSetup.elements, images: backgroundImages,
    storyboards: effectiveDisplaySettings.showStoryboardThumbs ? { shots: activeSetup.shots, cameras } : undefined,
    zoom: captureZoom ?? floorPlanZoom, fillPage: settings.floorplan.format?.fit === 'full',
  });

  const handleFloorPlanZoom = (dir: 1 | -1) => {
    setFloorPlanZoom((prev) => ({
      ...prev,
      z: Math.min(20, Math.max(1, prev.z * (dir > 0 ? 1.25 : 0.8))),
    }));
  };

  const handleFloorPlanPan = (dx: number, dy: number) => {
    setFloorPlanZoom((prev) => {
      const stepX = (fullWidth / prev.z) * 0.12;
      const stepY = (fullHeight / prev.z) * 0.12;
      return { ...prev, panX: prev.panX + dx * stepX, panY: prev.panY + dy * stepY };
    });
  };

  const resetFloorPlanZoom = () => setFloorPlanZoom({ z: 1, panX: 0, panY: 0 });

  return (
    <div
      id="export-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeExportModal();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-2 sm:p-4 md:p-5 select-none animate-in fade-in cursor-pointer"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Export & Print Studio"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-[94dvh] max-h-[96vh] w-full max-w-[98vw] cursor-default flex-col overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-2xl outline-hidden xl:max-w-[1600px]"
      >
        <style>{`@media print { html body #app-root { display: block !important; } }`}</style>
        {/* Top Control Bar (Hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3 text-ink print:hidden">
          {/* Brand & Studio Title */}
          <div className="flex items-center gap-3">
            <div className="studio-icon-tile"><Printer className="size-4" /></div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold">
                  Export & Print Studio
                </h3>
              </div>
            </div>
          </div>

          <PrintSectionTabs />

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Print / Save PDF */}
            <button
              onClick={() => void handlePdf(true)}
              disabled={isDownloadingPdf || !sections.length}
              className="flex items-center gap-1.5 px-3.5 py-1.5 border border-line bg-surface hover:bg-surface-hover text-ink rounded-lg text-xs font-semibold transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>

              <button
                onClick={() => void handlePdf(false)}
                disabled={isDownloadingPdf || !sections.length}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-accent hover:brightness-110 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </button>

            {exportSection === 'combined' && (
              <button
                onClick={() => void handleDownloadProductionPack()}
                disabled={isDownloadingPdf || !sections.length}
                className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-hover disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloadingPdf ? 'Creating Pack...' : 'Download Production Pack'}</span>
              </button>
            )}

            {/* PNG Export for Blueprint */}
            {exportSection === 'floorplan' && (
              <div className="flex items-center gap-1">
                <select
                  value={pngScale}
                  onChange={(e) => setPngScale(Number(e.target.value) as 2 | 3)}
                  aria-label="PNG resolution scale" title="PNG resolution scale"
                  className="px-1.5 py-1.5 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  <option value={2}>2x</option>
                  <option value={3}>3x</option>
                </select>
                <button
                  onClick={handleExportPng}
                  title="Download transparent high-resolution PNG"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-violet-600 hover:bg-violet-500 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>
              </div>
            )}

            {/* CSV for Shot List */}
            {(exportSection === 'shotlist') && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => exportShotListToCsv(activeSetup, project.title, shotScript ? { marks: allScriptMarks, lines: scriptLines } : undefined)}
                  title="Download this scene's shot list as Excel / CSV"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
                <button
                  onClick={() => exportProjectToCsv(project, shotScript ? { marks: allScriptMarks, lines: scriptLines } : undefined)}
                  title="Download the whole project (all scenes) as Excel / CSV"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>All Scenes</span>
                </button>
              </div>
            )}

            {/* Equipment Scope Switcher & CSV Export */}
            {exportSection === 'equipment' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() =>
                    exportEquipmentToCsv(
                      activeSetup,
                      project.title,
                      equipmentScope,
                      project.setups || [activeSetup]
                    )
                  }
                  title={`Download ${
                    equipmentScope === 'all' ? 'All Scenes Master Truck' : `Scene ${activeSetup.sceneNumber || '1'}`
                  } equipment manifest as Excel / CSV spreadsheet`}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            )}

            {/* Story board overlays for the blueprint */}
            {exportSection === 'floorplan' && <><button
              onClick={() => changeSettings({ shotlist: { ...settings.shotlist, thumbnails: !showStoryboards } })}
              title={showStoryboards ? 'Hide storyboard thumbnails in the shot list' : 'Show storyboard thumbnails in the shot list (the plan follows the Declutter settings)'}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                showStoryboards
                  ? 'bg-violet-600 text-white border-violet-500'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded border flex items-center justify-center text-[9px] ${
                  showStoryboards ? 'bg-white text-violet-700 border-white' : 'border-slate-500'
                }`}
              >
                {showStoryboards ? '✓' : ''}
              </span>
              Storyboards
            </button>
            {showStoryboards && (
              <select
                value={boardSize}
                onChange={(event) => setBoardSize(event.target.value as ShotListBoardSize)}
                title="Storyboard size in the shot list (same setting as the Shot list tab)"
                aria-label="Storyboard size in the shot list"
                className="px-1.5 py-1.5 rounded-lg text-xs font-semibold border bg-slate-800 text-slate-200 border-slate-700"
              >
                {SHOT_LIST_BOARD_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            )}</>}

            {/* Close Button */}
            <button
              onClick={closeExportModal}
              title="Close (Esc or click outside)"
              aria-label="Close (Esc or click outside)"
              className="studio-ghost-button ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Floor Plan Layer Customization Bar (Hidden when printing) */}
        {exportSection === 'floorplan' && settings.floorplan.blueprint && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-2 bg-slate-950 text-white border-b border-slate-800 text-xs print:hidden">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Blueprint Mode:
              </span>
              <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                <button
                  onClick={() => {
                    setExportViewMode('full');
                    setCustomOverrides({});
                  }}
                  title="Everything Turned ON: all camera cones, light beams, labels, Kelvin, dim %, blocking waypoints and cues"
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                    exportViewMode === 'full' && Object.keys(customOverrides).length === 0
                      ? 'bg-sky-700 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Full Blueprint (All ON)</span>
                </button>
                <button
                  onClick={() => {
                    setExportViewMode('canvas');
                    setCustomOverrides({});
                  }}
                  title="As Shown on Canvas: exactly matches your active floor plan workspace display toggles"
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                    exportViewMode === 'canvas' && Object.keys(customOverrides).length === 0
                      ? 'bg-sky-700 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>As Shown on Canvas</span>
                </button>
              </div>
            </div>

            <DeclutterMenu eff={eff} toggle={toggleOverride} overrides={customOverrides}
              onOpacity={(patch) => setCustomOverrides((prev) => ({ ...prev, ...patch }))}
              onReset={() => { setExportViewMode('canvas'); setCustomOverrides({}); }} />

            {/* Quick Layer Toggles */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] uppercase font-bold text-slate-500 mr-1">Layer Overrides:</span>
              <button
                type="button"
                onClick={() => toggleOverride('showFovCones', true)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                  eff.showFovCones
                    ? 'bg-sky-950 text-sky-300 border-sky-600/60'
                    : 'bg-slate-900 text-slate-500 border-slate-800'
                }`}
              >
                FOV Cones
              </button>
              <button
                type="button"
                onClick={() => toggleOverride('showLightBeams', true)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                  eff.showLightBeams
                    ? 'bg-amber-950 text-amber-300 border-amber-600/60'
                    : 'bg-slate-900 text-slate-500 border-slate-800'
                }`}
              >
                Light Beams
              </button>
              <button
                type="button"
                onClick={() => toggleOverride('showLabels', true)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                  eff.showLabels
                    ? 'bg-slate-800 text-slate-200 border-slate-600'
                    : 'bg-slate-900 text-slate-500 border-slate-800'
                }`}
              >
                Labels
              </button>
              <button
                type="button"
                onClick={() => {
                  const curr = eff.showLightKelvinLabels && eff.showLightIntensityLabels;
                  setCustomOverrides((prev) => ({
                    ...prev,
                    showLightKelvinLabels: !curr,
                    showLightIntensityLabels: !curr,
                  }));
                }}
                className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                  eff.showLightKelvinLabels || eff.showLightIntensityLabels
                    ? 'bg-amber-950 text-amber-300 border-amber-600/60'
                    : 'bg-slate-900 text-slate-500 border-slate-800'
                }`}
              >
                Kelvin & Dim %
              </button>
              <button
                type="button"
                onClick={() => toggleOverride('showWaypoints', true)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                  eff.showWaypoints
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-600/60'
                    : 'bg-slate-900 text-slate-500 border-slate-800'
                }`}
              >
                Waypoints
              </button>
              <button
                type="button"
                onClick={() => toggleOverride('showGrid', false)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                  eff.showGrid
                    ? 'bg-slate-800 text-slate-200 border-slate-600'
                    : 'bg-slate-900 text-slate-500 border-slate-800'
                }`}
              >
                Grid
              </button>
            </div>
          </div>
        )}

        {/* Mood-board options */}
        {exportSection === 'moodboard' && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] uppercase font-bold text-slate-500">Board:</span>
            <select
              value={exportBoard?.id ?? ''}
              onChange={(e) => setExportBoardId(e.target.value || null)}
              className="px-2 py-1.5 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
            >
              {moodBoards.length === 0 && <option value="">No mood boards yet</option>}
              {moodBoards.map((b) => (
                <option key={b.id} value={b.id}>{b.title}</option>
              ))}
            </select>
            <span className="text-[10px] text-slate-500">
              Layout, captions and the color palette are edited on the Mood Board tab (Collage view).
            </span>
          </div>
        )}

        {/* Script-sides options */}
        {exportSection === 'sides' && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] uppercase font-bold text-slate-500">Scenes:</span>
              <button onClick={() => { setSidesSceneIds(null); setSidesDayId(''); }} className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700">All</button>
              <button onClick={() => { setSidesSceneIds([]); setSidesDayId(''); }} className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700">None</button>
              <select
                value={sidesDayId}
                onChange={(e) => applySidesDay(e.target.value)}
                className="px-2 py-1.5 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
                aria-label="Take the scenes scheduled on a shooting day, in shooting order" title="Take the scenes scheduled on a shooting day, in shooting order"
              >
                <option value="">From shooting day…</option>
                {(project.productionDays ?? []).map((day) => (
                  <option key={day.id} value={day.id}>{day.name}{day.date ? ` · ${day.date}` : ''}</option>
                ))}
              </select>
              <span className="text-[10px] uppercase font-bold text-slate-500 ml-2">Character:</span>
              <select
                value={sidesCharacter}
                onChange={(e) => setSidesCharacter(e.target.value)}
                className="px-2 py-1.5 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <option value="">Everyone</option>
                {sidesCharacters.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
              <span className="text-[10px] text-slate-500">{sides.scenes.length} scene{sides.scenes.length === 1 ? '' : 's'} in these sides</span>
            </div>
            <div className="flex items-center gap-1 flex-wrap max-h-20 overflow-y-auto custom-scrollbar">
              {sceneChunks.map((chunk, index) => {
                const heading = chunk.lines[0];
                const number = heading.sceneNumber || String(index + 1);
                const on = sidesSceneIds === null || sidesSceneIds.includes(chunk.id);
                return (
                  <button
                    key={chunk.id}
                    onClick={() => {
                      const current = sidesSceneIds ?? sceneChunks.map((c) => c.id);
                      setSidesSceneIds(on ? current.filter((id) => id !== chunk.id) : [...current, chunk.id]);
                      setSidesDayId('');
                    }}
                    title={heading.text}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${
                      on ? 'bg-sky-700 border-sky-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-500'
                    } ${heading.omitted ? 'line-through' : ''}`}
                  >
                    {number}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Script-report options */}
        {exportSection === 'scriptreports' && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] uppercase font-bold text-slate-500">Include:</span>
            {([['scenes', 'Scene list'], ['characters', 'Characters'], ['locations', 'Locations'], ['elements', 'Elements'], ['dood', 'Day out of days']] as const).map(([key, label]) => (
              <label key={key} className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={reportSections[key]}
                  onChange={(e) => setReportSections((current) => ({ ...current, [key]: e.target.checked }))}
                  className="accent-sky-600"
                />
                {label}
              </label>
            ))}
            <span className="text-[10px] text-slate-500">{reportBreakdown.scenes.length} scenes · {reportCharacterEntries.length} characters · {reportDood.columns.length} shooting days</span>
          </div>
        )}

        {/* DMX patch options */}
        {exportSection === 'dmx' && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] text-slate-500">
              {dmxRows.length} patched fixture{dmxRows.length === 1 ? '' : 's'} in this scene · addresses and channel footprints come from each fixture's linked profile.
            </span>
          </div>
        )}

        {exportPreset === 'client-plan' && <div role="status" className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-muted px-4 py-1.5 text-xs text-ink">
          <span>Client production plan: private notes, open threads and releases are left out. Changes here are not saved to your folder.</span>
          <button type="button" className="rounded border border-line bg-surface px-2 py-0.5 font-medium hover:bg-surface-hover"
            onClick={() => openExportModal('combined')}>Back to my folder</button>
        </div>}
        {folderMode && <PrintPacketOrder key={exportPreset ?? 'saved'} title={project.title} folder={folder} revision={previewRevision}
          onChange={(next, moved) => updateFolder((current) => ({
            ...current, sections: next, pageArrangement: moved ? moveArrangedSection(current.pageArrangement, moved, next) : current.pageArrangement,
          }), 'Arrange production folder')}
          onArrangePages={(change) => updateFolder((current) => ({ ...current, pageArrangement: change(current.pageArrangement) }), 'Arrange folder pages')}
          onSingle={setExportSection} onPrintPdf={(id) => void handlePdf(true, [id])} onImport={addDocuments}
          onPlacement={(id, placement) => updateFolder((current) => ({ ...current, placements: { ...current.placements, [id]: placement } }), 'Position print section')}
          onPreview={getPreview} onPreviewFolder={getFolderPdf} onPageLayout={changePageLayout}
          onClientPlan={exportPreset ? undefined : () => openExportModal('combined', 'client-plan')}
          hasLogo={!!project.logo}
          onFormat={(patch) => updateFolder((current) => ({ ...current, presentation: { ...current.presentation, ...patch } }), 'Format production folder')}
        >{(id) => <>
            {sectionSettings(id)}
            {WRITING_PRINT_SECTIONS[id as keyof typeof WRITING_PRINT_SECTIONS] &&
              <ProductionWriting initialKind={WRITING_PRINT_SECTIONS[id as keyof typeof WRITING_PRINT_SECTIONS]} />}
          </>}</PrintPacketOrder>}

        {hasDetail && <div className="flex items-center gap-2 border-b border-line bg-surface px-4 py-1.5 text-ink">
          <div className="studio-segmented" role="group" aria-label="Document view">
            <button type="button" aria-pressed={detailSection !== exportSection} onClick={() => setDetailSection(undefined)}>PDF preview</button>
            <button type="button" aria-pressed={detailSection === exportSection} onClick={() => setDetailSection(exportSection as PacketSection)}>
              {exportSection === 'floorplan' ? 'Blueprint controls' : 'On-screen report'}
            </button>
          </div>
        </div>}
        {!folderMode && detailSection !== exportSection && <div className="min-h-0 flex-1 overflow-auto bg-surface">
          <PrintPageLayout key={exportSection} title={printSectionLabels[exportSection as PacketSection]}
            revision={previewRevision} onPreview={async () => renderPacketPdf([exportSection], await pdfContext())}
            section={exportSection} layouts={folder.pageLayouts} onPageLayout={changePageLayout}>
            {sectionSettings(exportSection)}
            {writingKind && <ProductionWriting initialKind={writingKind} />}
          </PrintPageLayout>
        </div>}

        {/* The floor plan SVG stays measurable when building the folder PDF. */}
        <div
          id="printable-content"
          aria-hidden={detailSection !== exportSection || folderMode || undefined}
          className={detailSection !== exportSection || folderMode
            ? 'invisible pointer-events-none absolute -left-[200vw] w-[min(1000px,90vw)] bg-white p-8 text-slate-900'
            : 'flex-1 overflow-y-auto bg-white p-8 text-slate-900 print:p-2 print:overflow-visible'}
        >
          {/* 1. Header Block (Standard Film Production Slate) */}
          <div className="border-b-2 border-slate-900 pb-4 mb-6">
            <div className="flex justify-between items-start gap-4">
              <div className="flex items-start gap-3 min-w-0">
                {project.logo && (
                  <ProjectImage
                    imageRef={project.logo}
                    alt=""
                    className="h-14 w-auto max-w-[9rem] object-contain flex-shrink-0"
                  />
                )}
                <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-xs font-mono font-bold uppercase bg-slate-900 text-white rounded">
                    CINEMATOGRAPHY PLAN
                  </span>
                  <span className="text-xs font-bold text-slate-600">
                    {exportSection === 'floorplan'
                      ? '• 2D FLOOR PLAN BLUEPRINT'
                      : exportSection === 'shotlist'
                      ? '• COVERAGE SHOT LIST'
                      : exportSection === 'storyboard'
                      ? '• STORYBOARD'
                      : exportSection === 'linedscript'
                      ? '• LINED SHOOTING SCRIPT'
                      : exportSection === 'equipment'
                      ? (equipmentScope === 'all' ? '• ALL SCENES MASTER TRUCK MANIFEST' : '• SCENE EQUIPMENT PACKAGE')
                      : exportSection === 'moodboard'
                      ? '• VISUAL MOOD BOARD COLLAGE'
                      : exportSection === 'sides'
                      ? '• SCRIPT SIDES'
                      : exportSection === 'crew'
                      ? '• PRODUCTION CONTACT LIST'
                      : exportSection === 'scriptreports'
                      ? '• SCRIPT BREAKDOWN REPORTS'
                      : exportSection === 'connections'
                      ? '• TECHNICAL CONNECTIONS'
                      : exportSection === 'dmx'
                      ? '• DMX PATCH SHEET'
                      : '• COMPLETE PRODUCTION PACKAGE'}
                  </span>
                </div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase mt-1">
                  {project.title}
                </h1>
                <h2 className="text-sm font-bold text-slate-700">
                  {exportSection === 'equipment' && equipmentScope === 'all'
                    ? `ALL ${project.setups?.length || 1} SCENES MASTER PRODUCTION MANIFEST`
                    : exportSection === 'sides'
                    ? (sidesDay ? `SIDES · ${sidesDay.name.toUpperCase()}${sidesDay.date ? ` · ${sidesDay.date}` : ''}` : `SIDES · ${sides.scenes.length} SCENE${sides.scenes.length === 1 ? '' : 'S'}`) + (sidesCharacter ? ` · ${sidesCharacter}` : '')
                    : exportSection === 'crew'
                    ? 'CREW, CAST & CONTACTS'
                    : exportSection === 'scriptreports'
                    ? 'SCENES · CHARACTERS · LOCATIONS · DAY OUT OF DAYS'
                    : exportSection === 'dmx'
                    ? `SCENE ${activeSetup.sceneNumber}: ${activeSetup.name} — DMX PATCH`
                    : `SCENE ${activeSetup.sceneNumber}: ${activeSetup.name}`}
                </h2>
                </div>
              </div>
              <div className="text-right text-xs text-slate-700 font-mono space-y-0.5">
                <p><strong>DATE:</strong> {project.date || new Intl.DateTimeFormat('en-CA').format(new Date())}</p>
                <p><strong>DIRECTOR:</strong> {project.director || '—'}</p>
                <p><strong>CINEMATOGRAPHER:</strong> {project.cinematographer || '—'}</p>
                <p><strong>LOCATION:</strong> {activeSetup.location} ({activeSetup.timeOfDay})</p>
              </div>
            </div>
          </div>

          {/* Mood-board collage document */}
          {exportSection === 'moodboard' && exportBoard && (
            <MoodboardPrintView board={exportBoard} srcs={exportImageSrcs} />
          )}

          {/* Script sides */}
          {exportSection === 'sides' && (
            scriptLines.length === 0 ? (
              <p className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg p-4">
                No screenplay yet — import or write one in the Script panel to generate sides.
              </p>
            ) : (
              <ScriptSidesPrintView
                sides={sides}
                title={project.title}
                subtitle={sidesDay ? `${sidesDay.name}${sidesDay.date ? ` · ${sidesDay.date}` : ''}` : project.date}
                characterFilter={sidesCharacter || undefined}
                logo={project.logo}
              />
            )
          )}

          {/* Script breakdown reports */}
          {exportSection === 'scriptreports' && (
            reportBreakdown.scenes.length === 0 ? (
              <p className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg p-4">
                No scene headings in the screenplay yet — write or import one in the Script panel.
              </p>
            ) : (
              <ScriptReportsPrintView
                productionTitle={project.title}
                scenes={reportBreakdown.scenes}
                characters={reportBreakdown.characters}
                characterReports={reportCharacterEntries}
                locations={reportBreakdown.locations}
                dood={reportDood}
                breakdownItems={project.breakdownItems}
                sections={reportSections}
                logo={project.logo}
              />
            )
          )}

          {/* DMX patch sheet */}
          {exportSection === 'dmx' && (
            dmxRows.length === 0 ? (
              <p className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg p-4">
                No DMX-controllable fixtures patched in this scene — link fixture profiles and addresses in the Inspector or the Gear panel.
              </p>
            ) : (
              <DmxPatchPrintView
                rows={dmxRows}
                productionTitle={project.title}
                sceneName={`Scene ${activeSetup.sceneNumber || ''}: ${activeSetup.name}`}
                embedded
              />
            )
          )}

          {/* Technical connections: signal-flow diagrams and their derived patch lists. */}
          {exportSection === 'connections' && (
            <ConnectionsPrintView
              {...buildConnectionsPrintModel(project, { diagramIds: settings.connections.diagramIds })}
              include={settings.connections}
            />
          )}

          {/* Power, rigging, load list and run of show: the four production
              sheets that had no way onto paper at all. Each is rendered from
              the same domain derivation its panel uses, so the sheet and the
              screen cannot disagree. */}
          {exportSection === 'power' && (
            <PowerPrintView
              {...buildPowerPrintModel(project, {
                planLights: powerPlanLights,
                profiles: fixtureCatalog.profiles,
                sceneName: `Scene ${activeSetup.sceneNumber || ''}: ${activeSetup.name}`,
              })}
            />
          )}

          {exportSection === 'rigging' && <RiggingPrintView {...buildRiggingPrintModel(project)} />}

          {exportSection === 'logistics' && (
            <LogisticsPrintView {...buildLogisticsPrintModel(project)} />
          )}

          {exportSection === 'continuity' && (
            <ContinuityPrintView {...buildContinuityPrintModel(project)} />
          )}

          {/* The two sheets that travel with the media, and the sheet the
              production office reads at wrap. All three derive from the
              continuity log — nothing here is typed twice. */}
          {exportSection === 'camerareport' && (
            <CameraReportPrintView {...buildCameraReportPrintModel(project)} embedded />
          )}

          {exportSection === 'soundreport' && (
            <SoundReportPrintView {...buildSoundReportPrintModel(project)} embedded />
          )}

          {exportSection === 'dailyprogress' && (
            dailyProgressModel === null ? (
              <p className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg p-4">
                No production days yet — a daily progress report is about one shooting day.
                Add a day in the Schedule module.
              </p>
            ) : (
              <DailyProgressPrintView {...dailyProgressModel} embedded />
            )
          )}

          {exportSection === 'runofshow' && (
            <RunOfShowPrintView {...buildRunOfShowPrintModel(project)} />
          )}

          {/* Production contact list */}
          {exportSection === 'crew' && (
            (project.people ?? []).length === 0 ? (
              <p className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg p-4">
                No contacts yet — add crew and cast in the Contacts module.
              </p>
            ) : (
              <ContactListPrintView
                people={project.people ?? []}
                characters={crewCharacters}
                castAssignments={project.castAssignments ?? []}
                showRates={crewShowRates}
                currency={project.budget?.settings.currency}
                logo={project.logo}
              />
            )
          )}

          {/* ========================================================================= */}
          {/* SECTION A: 2D FLOOR PLAN BLUEPRINT GRAPHIC                                */}
          {/* ========================================================================= */}
          {includes('floorplan') && (
            <div className="mb-8">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-sky-600" />
                  <span>Scene Floor Plan Blueprint</span>
                </h3>
                <span className="text-[11px] font-mono text-slate-500">
                  Scale: 1 Grid Unit = {activeSetup.gridSettings?.unit === 'm' ? '1.0m' : '3.0ft'}
                </span>
              </div>

              {/* Architectural SVG Blueprint Diagram */}
              <div className="relative border-2 border-slate-900 rounded-xl p-4 bg-white shadow-xs overflow-hidden">
                {/* Floor Plan Viewport Controls (zoom / pan the printed portion) */}
                <div className="absolute top-2 right-2 z-10 flex items-center gap-0.5 bg-white/95 border border-slate-300 rounded-lg shadow-md px-1 py-0.5 print:hidden">
                  <button
                    type="button"
                    onClick={() => handleFloorPlanZoom(-1)}
                    title="Zoom out (widen the printed portion)"
                    aria-label="Zoom out (widen the printed portion)"
                    className="p-1 rounded-md hover:bg-slate-200 text-slate-600"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center text-[10px] font-mono text-slate-700 select-none">
                    {Math.round(floorPlanZoom.z * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => handleFloorPlanZoom(1)}
                    title="Zoom in (focus the printed portion)"
                    aria-label="Zoom in (focus the printed portion)"
                    className="p-1 rounded-md hover:bg-slate-200 text-slate-600"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={resetFloorPlanZoom}
                    title="Reset view to fit the entire scene"
                    aria-label="Reset view to fit the entire scene"
                    className="p-1 rounded-md hover:bg-slate-200 text-slate-600"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-px h-4 bg-slate-300 mx-0.5" />
                  <button
                    type="button"
                    onClick={() => handleFloorPlanPan(-1, 0)}
                    title="Pan left"
                    aria-label="Pan left"
                    className="p-1 rounded-md hover:bg-slate-200 text-slate-600"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFloorPlanPan(0, -1)}
                    title="Pan up"
                    aria-label="Pan up"
                    className="p-1 rounded-md hover:bg-slate-200 text-slate-600"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFloorPlanPan(0, 1)}
                    title="Pan down"
                    aria-label="Pan down"
                    className="p-1 rounded-md hover:bg-slate-200 text-slate-600"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFloorPlanPan(1, 0)}
                    title="Pan right"
                    aria-label="Pan right"
                    className="p-1 rounded-md hover:bg-slate-200 text-slate-600"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <svg
                  ref={floorPlanSvgRef}
                  id="print-floorplan-svg"
                  data-setup-id={activeSetup.id}
                  viewBox={`${viewBoxMinX} ${viewBoxMinY} ${viewportWidth} ${viewportHeight}`}
                  className="w-full h-auto max-h-[500px]"
                  style={{ backgroundColor: '#ffffff' }}
                >
                  {/* Subtle Grid pattern for architectural context */}
                  <defs>
                    <pattern id="print-grid" width="50" height="50" patternUnits="userSpaceOnUse">
                      <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#e2e8f0" strokeWidth="1" />
                    </pattern>
                  </defs>
                  {eff.showGrid && (
                    <rect data-print-grid x={fullMinX} y={fullMinY} width={fullWidth} height={fullHeight} fill="url(#print-grid)" />
                  )}

                  {/* 0. Reference / Background Images (scout photo, blueprint, screenshot) */}
                  {backgroundImages.map((img) => (
                    <g
                      key={img.id || img.url}
                      transform={`translate(${img.x}, ${img.y}) rotate(${img.rotation || 0})`}
                    >
                      <rect
                        x={0}
                        y={0}
                        width={img.width}
                        height={img.height}
                        fill="none"
                        stroke="#94a3b8"
                        strokeWidth="1"
                        strokeDasharray="4 3"
                      />
                      <image
                        href={backgroundSrcs[img.url] ?? undefined}
                        x={0}
                        y={0}
                        width={img.width}
                        height={img.height}
                        opacity={Math.max(0.12, Math.min(1, img.opacity || 0.5))}
                        preserveAspectRatio="none"
                      />
                      {eff.showLabels && img.name && (
                        <text
                          x={4}
                          y={-6}
                          fontSize="9"
                          fontStyle="italic"
                          fill="#64748b"
                          fontFamily="sans-serif"
                        >
                          {img.name}
                        </text>
                      )}
                    </g>
                  ))}

                                    {/* 1. Walls, Doors & Windows */}
                  <WallLayer
                    gridSettings={activeSetup.gridSettings}
                    walls={walls}
                    doors={doors}
                    windows={windows}
                    selectedIds={[]}
                    showLightBeams={effectiveDisplaySettings.showLightBeams}
                    showDoorWindowLabels={effectiveDisplaySettings.showLabels && effectiveDisplaySettings.showDoorWindowLabels}
                    onSelect={() => {}}
                    categoryOpacity={effectiveDisplaySettings.categoryOpacity}
                    labelOpacity={(effectiveDisplaySettings.labelOpacity ?? 1) * (effectiveDisplaySettings.labelCategoryOpacity?.doorWindows ?? 1)}
                    labelColor={effectiveDisplaySettings.doorWindowLabelColor}
                  />

                  {/* 2. Basic Shapes (Zones, Carpets, Areas) */}
                  <ShapesLayer
                    shapes={shapes}
                    selectedIds={[]}
                    onSelect={() => {}}
                    canvasScale={1}
                  />

                  {/* 3. Dolly Tracks, Props, Measurements, Arrows, Texts */}
                  <RoadLayer
                    roads={roads}
                    selectedIds={[]}
                    onSelect={() => {}}
                    displaySettings={effectiveDisplaySettings}
                  />

                  <PropsLayer
                    propsList={props}
                    tracks={tracks}
                    measurements={measurements}
                    arrows={arrows}
                    texts={texts}
                    selectedIds={[]}
                    onSelect={() => {}}
                    pixelsPerUnit={activeSetup.gridSettings?.pixelsPerUnit || 50}
                    displaySettings={effectiveDisplaySettings}
                  />

                  {/* 3b. Cable / Patch Runs */}
                  <CableLayer
                    cables={cables}
                    selectedIds={[]}
                    onSelect={() => {}}
                    pixelsPerUnit={activeSetup.gridSettings?.pixelsPerUnit || 50}
                    displaySettings={effectiveDisplaySettings}
                  />

                  {/* 4. Lighting Fixtures, Beams & Flags */}
                  <LightingLayer
                    lights={lights}
                    selectedIds={[]}
                    onSelect={() => {}}
                    displaySettings={effectiveDisplaySettings}
                    gridSettings={activeSetup.gridSettings}
                  />

                  {/* 5. Actors & Blocking Waypoints */}
                  {actors.map((actor) => (
                    <ActorElementView
                      key={actor.id}
                      actor={actor}
                      isSelected={false}
                      isHighlighted={false}
                      currentBeat={1}
                      isPlaying={false}
                      onSelect={() => {}}
                      displaySettings={effectiveDisplaySettings}
                    />
                  ))}

                  {/* 6. Cameras, FOV Cones & Shots */}
                  {cameras.map((camera) => (
                    <CameraElementView
                      key={camera.id}
                      camera={camera}
                      shot={getShotForCamera(camera)}
                      isSelected={false}
                      isHighlighted={false}
                      currentBeat={1}
                      isPlaying={false}
                      onSelect={() => {}}
                      displaySettings={effectiveDisplaySettings}
                    />
                  ))}

                  {/* 7. Storyboard Thumbnails pinned near camera */}
                  {effectiveDisplaySettings.showStoryboardThumbs && (
                    <StoryboardThumbLayer
                      items={storyboardThumbs}
                      canvasScale={1}
                      aspectRatio={sceneAspectRatio}
                      isInteractive={false}
                      onSelectCamera={() => {}}
                    />
                  )}

                  {/* 8. Freehand annotations — identical geometry and styling to the live canvas. */}
                  <FreehandStrokeLayer strokes={strokes} />

                  {/* 8b. Callout annotations — same shared renderer as the live canvas. */}
                  <AnnotationLayer
                    annotations={annotations}
                    allElements={printableElements}
                    selectedIds={[]}
                    onSelect={() => {}}
                    isLight
                  />
                </svg>
              </div>

              <p className="text-[10px] text-slate-500 mt-2">
                Blocking beats: <span className="font-bold text-sky-700">blue</span> = camera moves — the ghost body
                and its coverage cone show where the camera sits and looks on each beat —{' '}
                <span className="font-bold text-emerald-700">green</span> = actor blocking, with a ghost figure at every
                beat. Beat numbers match the timeline.
              </p>

              {/* Blueprint Legend Bar */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3 text-xs">
                <div className="p-2.5 bg-slate-50 border border-slate-300 rounded-lg">
                  <span className="font-bold uppercase text-[10px] text-slate-700 block mb-1">
                    Actors & Blocking ({actors.length})
                  </span>
                  <div className="space-y-0.5 text-[11px]">
                    {actors.map((a) => (
                      <div key={a.id} className="flex justify-between">
                        <strong>[{a.characterLetter}] {a.name}</strong>
                        <span className="text-slate-600">{a.isStanding ? 'Standing' : 'Seated'}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-2.5 bg-slate-50 border border-slate-300 rounded-lg">
                  <span className="font-bold uppercase text-[10px] text-slate-700 block mb-1">
                    Scene Summary
                  </span>
                  <div className="space-y-0.5 text-[11px] text-slate-700">
                    <div className="flex justify-between">
                      <span>Aspect Ratio:</span>
                      <strong className="font-mono">{sceneAspectRatio}:1</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Coverage Shots:</span>
                      <strong className="font-mono">{activeSetup.shots.length} planned shots</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {includes('floorplan') && settings.floorplan.scene3d && <Scene3DPrintPage view={settings.floorplan.sceneView ?? sceneView} setup={activeSetup} />}

          {/* ========================================================================= */}
          {/* SECTION B: COVERAGE SHOT LIST BREAKDOWN TABLE                              */}
          {/* ========================================================================= */}
          {(exportSection === 'shotlist') && (
            <div className="mb-8 print-section">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <Film className="w-4 h-4 text-sky-600" />
                  <span>Coverage & Shot Breakdown Sheet</span>
                </h3>
                <span className="font-mono text-xs font-bold text-slate-700">
                  {listedShotSetups.reduce((total, setup) => total + setup.shots.length, 0)} Planned Shots
                </span>
              </div>

              <div className="border border-slate-900 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-900 text-slate-900 font-bold">
                      {showStoryboards && (
                        <th className="p-2.5" style={{ width: PRINT_BOARD_WIDTH[boardSize] + 20 }}>STORY</th>
                      )}
                      <th className="p-2.5 font-mono w-16">SHOT #</th>
                      <th className="p-2.5 w-14">CAM</th>
                      <th className="p-2.5 w-14">SIZE</th>
                      <th className="p-2.5 w-14 font-mono">LENS</th>
                      <th className="p-2.5 w-24">ANGLE</th>
                      <th className="p-2.5 w-24">MOVEMENT</th>
                      <th className="p-2.5">FRAMING & ACTION DESCRIPTION</th>
                      <th className="p-2.5 font-mono w-20 text-center">TAKES</th>
                      <th className="p-2.5 font-mono w-16 text-center">DONE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-300">
                    {listedShotSetups.flatMap((setup) => setup.shots.map((shot) => ({ setup, shot }))).map(({ setup, shot }) => {
                      const linkedCam = (setup.id === activeSetup.id ? cameras : setup.elements.filter((e) => e.type === 'camera') as CameraElement[])
                        .find((c) => c.id === shot.cameraId);
                      return (
                        <tr key={shot.id} className="hover:bg-slate-50">
                          {showStoryboards && (
                            <td className="p-2.5 align-middle">
                              {keyFrameImage(shot) ? (
                                <div
                                  className="overflow-hidden rounded border border-slate-300 bg-slate-100"
                                  style={{ width: PRINT_BOARD_WIDTH[boardSize], aspectRatio: `${sceneAspectRatio} / 1` }}
                                >
                                  <ProjectImage
                                    imageRef={keyFrameImage(shot)}
                                    alt={`Storyboard ${shot.shotNumber}`}
                                    className="w-full h-full"
                                    style={{
                                      objectFit: keyFrameFit(shot),
                                      objectPosition: `${shot.storyboardPosition?.x ?? 50}% ${shot.storyboardPosition?.y ?? 50}%`,
                                    }}
                                  />
                                </div>
                              ) : (
                                <div className="w-16 h-10 rounded border border-dashed border-slate-300 flex items-center justify-center text-[9px] text-slate-400">
                                  No story
                                </div>
                              )}
                            </td>
                          )}
                          <td className="p-2.5 font-mono font-black text-slate-900 text-sm">
                            {shot.shotNumber}
                          </td>
                          <td className="p-2.5 font-bold">
                            {linkedCam ? linkedCam.cameraLabel : '—'}
                          </td>
                          <td className="p-2.5 font-bold uppercase">
                            {shot.shotSize}
                          </td>
                          <td className="p-2.5 font-mono">
                            {shot.lensMm}mm
                          </td>
                          <td className="p-2.5 text-slate-800">
                            {shot.cameraAngle}
                          </td>
                          <td className="p-2.5 text-slate-800">
                            {effectiveMovement(shot, linkedCam)}
                          </td>
                          <td className="p-2.5 text-slate-800">
                            <div className="font-bold text-slate-900">{shot.name}</div>
                            {shot.framingDescription && (
                              <div className="text-[11px] text-slate-600 mt-0.5">
                                {shot.framingDescription}
                              </div>
                            )}
                            {shot.equipmentNotes && (
                              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                                Equipment: {shot.equipmentNotes}
                              </div>
                            )}
                          </td>
                          <td className="p-2.5 font-mono text-center font-bold">
                            {shot.takesCount || 0}
                          </td>
                          <td className="p-2.5 text-center">
                            <div className="w-4 h-4 border border-slate-900 rounded mx-auto" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* SECTION E: PRODUCTION EQUIPMENT PACKAGE & GEAR MANIFEST                   */}
          {/* ========================================================================= */}
          {(exportSection === 'equipment') && (
            <div className="mb-8 print-section">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <Boxes className="w-4 h-4 text-sky-600" />
                  <span>
                    {equipmentScope === 'all'
                      ? 'Master Production Equipment Package & Truck Manifest (All Scenes)'
                      : `Scene ${activeSetup.sceneNumber || '1'} Equipment Package`}
                  </span>
                </h3>
                <span className="font-mono text-xs font-bold text-slate-700">
                  {exportEquipmentItems.reduce((sum, i) => sum + i.quantity, 0)} TOTAL UNITS · {exportEquipmentItems.length} GEAR TYPES
                </span>
              </div>

              {exportEquipmentItems.length === 0 ? (
                <p className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg p-4">
                  No equipment recorded for this scene. Add cameras, lights, or custom gear in the Equipment tab.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {EQUIPMENT_CATEGORIES.map((cat) => {
                    const items = exportEquipmentItems.filter((i) => i.category === cat.key);
                    if (items.length === 0) return null;
                    const catTotal = items.reduce((sum, i) => sum + i.quantity, 0);

                    return (
                      <div key={cat.key} className="border border-slate-900 rounded-lg overflow-hidden break-inside-avoid">
                        {/* Rubric Header Banner */}
                        <div className="bg-slate-100 px-3 py-1.5 border-b border-slate-900 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black uppercase tracking-wider text-slate-900">
                              {cat.label}
                            </span>
                            <span className="text-[10px] font-mono text-slate-600">
                              ({items.length} items · {catTotal} units)
                            </span>
                          </div>
                        </div>

                        {/* Rubric Table */}
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-300 text-slate-700 font-bold text-[10px] font-mono uppercase">
                              <th className="p-2 w-12 font-mono text-center">QTY</th>
                              <th className="p-2 w-1/5">BRAND</th>
                              <th className="p-2 w-1/4">UNIT NAME & MODEL</th>
                              <th className="p-2 w-1/5">ROLE / FUNCTION</th>
                              <th className="p-2">SPECS / OUTPUT / NOTES</th>
                              {equipmentScope === 'all' && (
                                <th className="p-2 w-1/5 font-mono text-[9px]">SCENE BREAKDOWN</th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {items.map((item) => {
                              const masterItem = isMasterEquipmentItem(item) ? item : null;

                              return (
                                <tr key={item.id} className="hover:bg-slate-50/60 font-mono">
                                  <td className="p-2 align-top font-mono font-bold text-sky-700 text-center">
                                    x{item.quantity}
                                  </td>
                                  <td className="p-2 align-top font-semibold text-slate-800 font-sans">
                                    {item.brand || '—'}
                                  </td>
                                  <td className="p-2 align-top font-sans">
                                    <div className="font-bold text-slate-900">{item.name}</div>
                                    {item.model && item.model !== item.name && (
                                      <div className="text-[10px] font-mono text-slate-500">{item.model}</div>
                                    )}
                                    {item.packageItems && item.packageItems.length > 0 && (
                                      <div className="mt-1.5 pt-1 border-t border-slate-200 text-[10px] text-slate-700">
                                        <div className="font-bold text-slate-800 font-mono text-[9px] uppercase tracking-wider mb-0.5">
                                          📦 Package Kit Components:
                                        </div>
                                        <div className="space-y-0.5 font-mono text-[9px]">
                                          {item.packageItems.map((pkgSub) => (
                                            <div key={pkgSub.id} className="flex items-center gap-1">
                                              <span className="font-bold text-sky-700">└─ x{pkgSub.quantity}</span>
                                              <span className="font-semibold text-slate-900">{pkgSub.name}</span>
                                              {pkgSub.brand && <span className="text-slate-500">({pkgSub.brand})</span>}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </td>
                                  <td className="p-2 align-top text-slate-700 font-sans">
                                    {item.roleOrFunction ? (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-semibold">
                                        {item.roleOrFunction}
                                      </span>
                                    ) : (
                                      '—'
                                    )}
                                  </td>
                                  <td className="p-2 align-top text-slate-600 text-[11px] leading-relaxed font-sans">
                                    {item.specs || '—'}
                                  </td>
                                  {equipmentScope === 'all' && masterItem && (
                                    <td className="p-2 align-top text-[10px] font-mono text-slate-600">
                                      <div>
                                        {describeSceneUsage(masterItem, { sceneLabel: 'Sc' }).join(', ')}
                                      </div>
                                      <div className="text-[9px] text-slate-400 mt-0.5">
                                        Peak: {masterItem.maxConcurrentQuantity} concurrent
                                      </div>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {(exportSection === 'storyboard') && (
            <div className="mb-8">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-violet-600" />
                  <span>Storyboard</span>
                </h3>
                <span className="font-mono text-xs font-bold text-slate-700">
                  {orderedStoryboardShots(activeSetup).reduce(
                    (sum, s) =>
                      sum +
                      visibleStoryboardSlots(
                        s,
                        cameras.find((c) => c.id === s.cameraId),
                        omitBlankWaypoints
                      ).length,
                    0
                  )}{' '}
                  FRAME{orderedStoryboardShots(activeSetup).length === 1 ? '' : 'S'} ·{' '}
                  {activeSetup.aspectRatio || '16:9'}
                </span>
              </div>

              {activeSetup.shots.length === 0 ? (
                <p className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg p-4">
                  No shots in this scene yet.
                </p>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {orderedStoryboardShots(activeSetup).map((shot) => {
                    const cam = cameras.find((camera) => camera.id === shot.cameraId);
                    // One printed frame per camera keyframe (blank waypoints optionally omitted)
                    const frameSlots = visibleStoryboardSlots(shot, cam, omitBlankWaypoints);
                    const hasMove = frameSlots.length > 1;
                    return (
                      <div
                        key={shot.id}
                        className="border border-slate-300 rounded-lg overflow-hidden break-inside-avoid"
                      >
                        <div className="relative border-b border-slate-300">
                          {/* A move prints both frames stacked over each other */}
                          <div className={hasMove ? 'flex flex-col gap-1 bg-slate-200 p-0.5' : ''}>
                            {frameSlots.map((slot) => {
                              const image = slot.frame?.image;
                              const fit = slot.frame?.fit || 'cover';
                              return (
                                <div
                                  key={slot.key}
                                  className="relative w-full bg-slate-100"
                                  style={{ aspectRatio: String(sceneAspectRatio) }}
                                >
                                  {image ? (
                                    <ProjectImage
                                      imageRef={image}
                                      alt=""
                                      className="absolute inset-0 w-full h-full"
                                      style={{ objectFit: fit }}
                                    />
                                  ) : (
                                    // Shots without artwork still print their frame,
                                    // so the board can be drawn in by hand on set.
                                    <span className="absolute inset-0 flex items-center justify-center text-[10px] text-slate-400">
                                      (no storyboard)
                                    </span>
                                  )}
                                  {hasMove && slot.short && (
                                    <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-slate-900 text-white text-[8px] font-mono font-bold">
                                      {slot.short}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-mono font-bold">
                            {shot.shotNumber}
                          </span>
                          {effectiveMovement(shot, cam) && (
                            <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-amber-500 text-black text-[9px] font-bold">
                              {effectiveMovement(shot, cam)}
                            </span>
                          )}
                        </div>
                        <div className="p-1.5">
                          <p className="text-[11px] font-bold text-slate-900 leading-snug">{shot.name}</p>
                          {shot.framingDescription && (
                            <p className="text-[10px] text-slate-600 leading-snug mt-0.5">
                              {shot.framingDescription}
                            </p>
                          )}
                          <p className="text-[9px] font-mono text-slate-500 mt-1">
                            {shot.shotSize} · {shot.lensMm}mm · {effectiveMovement(shot, cam)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* SECTION L1: AV (2-COLUMN) SCRIPT                                           */}
          {/* ========================================================================= */}
          {/* Its own section, and part of the complete package whenever there are
              rows. It used to print only while the script panel sat in AV mode — a
              screenplay-shaped condition on a document that has no screenplay in
              it, so a production with an AV script could not print one without
              flipping a mode that has nothing to do with the document. */}
          {(exportSection === 'avscript') && (
            <div className="mb-8 print-section">
              <AvScriptPrintView rows={avScriptRows || []} shots={allShots} />
            </div>
          )}

          {/* ========================================================================= */}
          {/* SECTION L2: LINED SHOOTING SCRIPT                                          */}
          {/* ========================================================================= */}
          {(exportSection === 'linedscript') && (
            <div className="mb-8">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-violet-600" />
                    <span>{settings.linedscript.linings === 'plain' ? 'Screenplay' : 'Lined Shooting Script'}</span>
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-700">
                      {allScriptMarks.length} LINED SHOT{allScriptMarks.length === 1 ? '' : 'S'}
                    </span>
                  </div>
                </div>
                {scriptLines.length === 0 ? (
                  <p className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg p-4">
                    No screenplay imported for this scene — load one in the Script panel to print a lined script.
                  </p>
                ) : (
                  <div className="border border-slate-300 rounded-lg p-3 bg-white">
                    {/* The cover, when the production has asked for one. It is
                        a page of its own, so it breaks before the script. */}
                    {showScriptTitlePage && project.titlePage && hasTitlePageContent(project.titlePage, project.scriptTitle) && (
                      <TitlePageView page={project.titlePage} fallbackTitle={project.scriptTitle} fontSize={11} print isLight />
                    )}
                    {printedScriptLines.length === 0 ? (
                      <p className="text-xs text-slate-500 p-3">
                        Nothing is lined yet — line a shot in the Script panel, or switch to “Full screenplay”.
                      </p>
                    ) : (
                      <LinedScriptPage
                        lines={settings.linedscript.linings === 'plain' ? scriptLines : printedScriptLines}
                        marks={settings.linedscript.linings === 'plain' ? [] : allScriptMarks}
                        coverage={coverage}
                        shots={allShots}
                        fontSize={11}
                        showShotSize={eff.showShotSizeInScript !== false}
                        boldCharacters={boldScriptCharacters}
                        showSceneNumbers={showSceneNumbers}
                        isLight
                        print
                        revisionIndex={currentRevisionColor(project).index}
                        contdLineIds={screenplayLayoutOptions(project.screenplayLayout).autoContd ? autoContdCueIds(scriptLines) : undefined}
                        pageStarts={project.scriptPageLock ? new Map(pageLabels(printedScriptLines, project.scriptPageLock, screenplayLayoutOptions(project.screenplayLayout)).starts.map((start) => [start.lineId, start.label] as const)) : undefined}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Print Footer */}
          <div className="hidden print:flex items-center justify-between border-t border-slate-300 pt-3 mt-6 text-[10px] text-slate-500 font-mono">
            <span>{project.title || 'Cinematography Plan'} — Scene {activeSetup.sceneNumber}: {activeSetup.name}</span>
            <span>Generated on {formatDocumentDate()} · OpenShotDesigner</span>
          </div>
        </div>
      </div>
    </div>
  );
};
