import { ElementPositionControls } from './shared/ElementPositionControls';
import React, { useId } from 'react';
import { LANGUAGE_SWITCHING_ENABLED } from '../../config/features';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import {
  ActorElement,
  AnnotationElement,
  ArrowElement,
  CableElement,
  CameraElement,
  DoorElement,
  FloorPlanElement,
  LightElement,
  PropElement,
  RoadElement,
  SceneSetup,
  ShapeElement,
  StrokeElement,
  TextElement,
  TrackElement,
  WallElement,
  Waypoint,
  WindowElement,
} from '../../types';
import { ASPECT_RATIOS } from '../../constants/presets';
import { parseOption, parseOptionFrom } from '../../domain/optionValue';

/** The four values the Lighting / Time of Day options declare. */
const TIME_OF_DAY_VALUES = ['Day INT', 'Night INT', 'Day EXT', 'Night EXT'] as const;
import { cloneSetupWithNewIds } from '../../domain/clone';
import { createId } from '../../domain/ids';
import { bakeGroupRotation, groupPivotOf } from '../../domain/plan';
import { DISPLAY_FACINGS, shownRotation, storedRotation, usesFacingRotation } from '../../domain/plan/rotation';
import { linkSetupToSceneCommand } from '../../domain/commands';
import { NOT_IN_SCRIPT, sceneOfSetup } from '../../domain/script/setupLink';
import { LayersPanel } from '../canvas/LayersPanel';
import type { DisplaySettings } from '../../context/FloorPlanContext';

import { loadLogoFile } from '../../utils/image';
import { FresnelLightIcon, MovieCameraIcon } from '../icons/ProductionIcons';
import {
  Compass,
  Copy,
  Crosshair,
  Eye,
  Film,
  Image as ImageIcon,
  ImagePlus,
  Lock,
  MapPin,
  Move3d,
  Palette,
  RotateCcw,
  RotateCw,
  Ruler,
  Sliders,
  Sun,
  Trash2,
  Tv,
  Unlock,
  User,
  Users,
  Tags,
  Grid3x3,
  AlignLeft,
  AlignRight,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignStartVertical,
  AlignEndVertical,
  AlignHorizontalSpaceBetween,
  AlignVerticalSpaceBetween,
  Layers,
  Package,
} from 'lucide-react';
import { AssembliesPanel, promptSaveAssemblyFromIds } from '../canvas/AssembliesPanel';
import { PlanSettingsHeader } from './PlanSettingsHeader';

type AlignMode = 'left' | 'right' | 'hcenter' | 'top' | 'bottom' | 'vcenter';

interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Approximate 2D bounding box of an element on the floor plan, used for align/distribute. */
function getElementBounds(el: FloorPlanElement): Bounds {
  if (el.type === 'prop' || el.type === 'shape') {
    const w = el.width || 80;
    const h = el.height || 50;
    return { minX: el.x - w / 2, minY: el.y - h / 2, maxX: el.x + w / 2, maxY: el.y + h / 2 };
  }
  if (el.type === 'wall') {
    const x2 = el.x2 ?? el.x;
    const y2 = el.y2 ?? el.y;
    return { minX: Math.min(el.x, x2), minY: Math.min(el.y, y2), maxX: Math.max(el.x, x2), maxY: Math.max(el.y, y2) };
  }
  if (el.type === 'door' || el.type === 'window') {
    const w = el.width || 60;
    const h = 18;
    return { minX: el.x - w / 2, minY: el.y - h / 2, maxX: el.x + w / 2, maxY: el.y + h / 2 };
  }
  if (el.type === 'light') return { minX: el.x - 14, minY: el.y - 14, maxX: el.x + 14, maxY: el.y + 14 };
  if (el.type === 'actor') return { minX: el.x - 22, minY: el.y - 22, maxX: el.x + 22, maxY: el.y + 22 };
  if (el.type === 'camera') return { minX: el.x - 22, minY: el.y - 22, maxX: el.x + 22, maxY: el.y + 22 };
  return { minX: el.x - 15, minY: el.y - 15, maxX: el.x + 15, maxY: el.y + 15 };
}

/** Compact on/off pill used in the Display & Labels panel */
import { CameraInspector } from './elements/CameraInspector';
import { ActorInspector } from './elements/ActorInspector';
import { PropInspector } from './elements/PropInspector';
import { WallInspector } from './elements/WallInspector';
import { TrackInspector } from './elements/TrackInspector';
import { RoadInspector } from './elements/RoadInspector';
import { DoorInspector } from './elements/DoorInspector';
import { WindowInspector } from './elements/WindowInspector';
import { TextInspector } from './elements/TextInspector';
import { ShapeInspector } from './elements/ShapeInspector';
import { ArrowInspector } from './elements/ArrowInspector';
import { AnnotationInspector, ElementAnnotationsSection } from './elements/AnnotationInspector';
import { CableInspector } from './elements/CableInspector';
import { LightInspector } from './elements/LightInspector';
import { compassPoint, formatSunTime, sceneSunPlan } from '../../domain/sun';
import { ProjectImage } from '../common/ProjectImage';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { DOCUMENT_LANGUAGE_LABELS, DOCUMENT_LANGUAGES } from '../../domain/documentText';
import { clearMasterPlanCommand, setDocumentLanguageCommand, setMasterPlanCommand, setSetupLocationCommand, updateProductionDetailsCommand } from '../../domain/commands';
import type { DocumentLanguage } from '../../domain/documentText';
import {
  ColorField,
  PillToggle,
  RubricSection,
} from './shared/InspectorPrimitives';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

/** Aspect-ratio preset labels live in constants; only their display is translated here. */
const ASPECT_LABEL_KEYS: Record<string, I18nKey> = {
  "16:9 (1.78:1 HD/UHD)": 'inspector.1691781HDUHD',
  "2.39:1 (Anamorphic Scope)": 'inspector.2391AnamorphicScope',
  "1.85:1 (Theatrical Flat)": 'inspector.1851TheatricalFlat',
  "4:3 (Classic Academy 1.33:1)": 'inspector.43ClassicAcademy1331',
  "9:16 (Vertical Video)": 'inspector.916VerticalVideo',
};

/** Element type values are domain data; only their display is translated. */
const ELEMENT_TYPE_KEYS: Record<string, I18nKey> = {
  camera: 'inspector.camera', actor: 'inspector.actor', light: 'inspector.light', prop: 'inspector.prop', wall: 'inspector.wall',
  door: 'inspector.door', window: 'inspector.window', text: 'inspector.text', shape: 'inspector.shape', arrow: 'inspector.arrow',
  track: 'inspector.track', road: 'inspector.road', cable: 'inspector.cable', annotation: 'inspector.annotation',
  stroke: 'inspector.stroke', measurement: 'inspector.measurement',
};

/** Facing labels come from domain/plan/rotation; only their display is translated. */
const FACING_LABEL_KEYS: Record<string, I18nKey> = {
  Down: 'inspector.downFacing', Left: 'inspector.leftFacing', Up: 'inspector.upFacing', Right: 'inspector.rightFacing',
};

export const InspectorPanel: React.FC = () => {
  const { t } = useLanguage();
  // Prefix for pairing each caption with its control (`htmlFor`/`id`). From
  // `useId` so two instances of this panel on screen cannot collide — the
  // captions used to be plain siblings with no `htmlFor`, which meant screen
  // readers announced every one of these inputs unlabelled.
  const fieldId = useId();
  const logoInputRef = React.useRef<HTMLInputElement>(null);
  const { activeSetup, project, runCommand, selectedElementIds, updateElement, deleteSelectedElements, duplicateSelected, updateSetupMeta, setActiveSetupId, rotateElementBy, backgroundImages, selectedBackgroundId, setSelectedBackgroundId, updateBackgroundImage, removeBackgroundImage, displaySettings, updateDisplaySettings, updateMultipleElements, setGridSettings, calibratingBackgroundId, startBackgroundCalibration, cancelBackgroundCalibration } = useFloorPlan();
  const linkedScene = sceneOfSetup(activeSetup, project.scriptScenes ?? []);
  const { notice, prompt } = useDialogs();
  const { theme } = useWorkspaceUI();

  /**
   * Sun planning for this scene (plan §37). Everything derives from the linked
   * location's pin; with no pin there is nothing to compute and the section
   * says so instead of guessing coordinates.
   */
  const sunLocation = React.useMemo(() => {
    const location = (project.locations ?? []).find((l) => l.id === activeSetup.locationId);
    return location?.lat !== undefined && location?.lng !== undefined ? location : null;
  }, [project.locations, activeSetup.locationId]);

  /**
   * The scrubber's time is a time AT THE LOCATION. `sceneSunPlan` resolves it
   * through the location's zone and returns the position and the day's events
   * together, so this panel and the plan overlay cannot disagree about where
   * the sun is.
   */
  const sunPlan = React.useMemo(
    () =>
      sceneSunPlan({
        lat: sunLocation?.lat,
        lng: sunLocation?.lng,
        timeZone: sunLocation?.timeZone,
        date: activeSetup.sunSettings?.date || project.date,
        timeMinutes: activeSetup.sunSettings?.timeMinutes,
      }),
    [sunLocation, activeSetup.sunSettings?.date, activeSetup.sunSettings?.timeMinutes, project.date],
  );

  const sunDayTimes = sunPlan?.times ?? null;
  /** Every printed clock below is in the location's zone, not the machine's. */
  const sunZoneId = sunPlan?.timeZone.id;

  const sunReadout = React.useMemo(() => {
    if (!sunPlan) return null;
    const { position } = sunPlan;
    return position.elevationDeg > 0
      ? `${compassPoint(position.azimuthDeg)} ${Math.round(position.elevationDeg)}°`
      : t('inspector.belowHorizon');
  }, [sunPlan, t]);

  const patchSunSettings = (updates: Partial<NonNullable<SceneSetup['sunSettings']>>) =>
    updateSetupMeta({ sunSettings: { ...(activeSetup.sunSettings ?? {}), ...updates } });

  /** "07:30" from minutes past midnight. */
  const formatMinutesOfDay = (minutes: number): string =>
    `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

  const isLight = theme === 'light';

  // --- Location link (plan §4.13 semantic links + §13 master plans) ---

  const assignedLocation = (project.locations ?? []).find(
    (l) => l.id === activeSetup.locationId
  );
  /** The setup currently declared as master plan for the assigned location. */
  const masterSetupForLocation = assignedLocation
    ? project.setups.find((s) => s.masterPlanForLocationId === assignedLocation.id)
    : undefined;
  const isThisSetupTheMaster =
    !!assignedLocation &&
    (activeSetup.masterPlanForLocationId === assignedLocation.id ||
      assignedLocation.masterPlanId === activeSetup.id);

  /** Assign/unassign the semantic location link; releases mastership cleanly. */
  const assignSetupLocation = (locationId: string) => {
    runCommand(setSetupLocationCommand, { setupId: activeSetup.id, locationId: locationId || undefined }, { domain: 'plan' });
  };

  /**
   * Declare this setup as THE reusable master plan for its assigned location.
   * Both sides stay in sync (SceneSetup.masterPlanForLocationId §4.13 and
   * Location.masterPlanId), in one write; any previous claimant is demoted.
   */
  const makeThisSetupMasterPlan = () => {
    if (!activeSetup.locationId) return;
    runCommand(setMasterPlanCommand, { setupId: activeSetup.id }, { domain: 'plan' });
  };

  const unsetMasterPlan = () => {
    if (!assignedLocation) return;
    runCommand(clearMasterPlanCommand, { setupId: activeSetup.id }, { domain: 'plan' });
  };

  /**
   * Detach-style copy (§13.1): snapshot the master plan's elements into THIS
   * setup with fresh ids — future edits stay independent on both sides.
   */
  const insertCopyOfMasterElements = () => {
    if (!masterSetupForLocation) return;
    const cloned = cloneSetupWithNewIds(masterSetupForLocation);
    updateSetupMeta({ elements: [...activeSetup.elements, ...cloned.elements] });
  };

  // Dedicated Reference Image inspector — shown when a background image is
  // selected on the canvas (separate from the Scene Setup inspector).
  const selectedBg = backgroundImages.find((b) => b.id === selectedBackgroundId);
  if (selectedBg) {
    return (
      <div
        id="inspector-panel-image"
        className={`flex flex-col h-full text-xs p-4 space-y-4 select-none overflow-y-auto ${
          'bg-surface text-ink'
        }`}
      >
        <div className={`flex items-center justify-between pb-3 border-b border-line`}>
          <div className="flex items-center gap-2 min-w-0">
            <ImageIcon className="w-4 h-4 text-teal-500 flex-shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-wider truncate">
              {t('inspector.referenceImage')}
            </h3>
          </div>
          <button
            onClick={() => setSelectedBackgroundId(null)}
            title={t('inspector.closeImageSettingsBackToSceneSetup')}
            aria-label={t('inspector.closeImageSettingsBackToSceneSetup')}
            className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
              'text-ink-muted hover:bg-surface-muted'
            }`}
          >
            ✕
          </button>
        </div>

        {/* Thumbnail preview */}
        <div className={`rounded-xl overflow-hidden border border-line`}>
          <div
            className="w-full h-32 bg-slate-100 flex items-center justify-center"
            style={{ backgroundImage: 'linear-gradient(45deg,#e2e8f0 25%,transparent 25%,transparent 75%,#e2e8f0 75%),linear-gradient(45deg,#e2e8f0 25%,transparent 25%,transparent 75%,#e2e8f0 75%)', backgroundSize: '16px 16px', backgroundPosition: '0 0, 8px 8px' }}
          >
            <img
              src={selectedBg.url}
              alt={selectedBg.name || t('inspector.referenceImage2')}
              className="max-h-32 max-w-full object-contain"
              style={{ opacity: selectedBg.opacity ?? 0.5 }}
            />
          </div>
        </div>

        {/* Name */}
        <div>
          <label htmlFor={`${fieldId}-image-name`} className={`block mb-1 font-medium text-ink-muted`}>
            {t('inspector.imageName')}
          </label>
          <input id={`${fieldId}-image-name`}
            type="text"
            value={selectedBg.name || ''}
            onChange={(e) => updateBackgroundImage(selectedBg.id, { name: e.target.value })}
            placeholder={t('inspector.eGFloorplanScanScoutPhoto')}
            className={`w-full border rounded-lg p-2 focus:border-teal-500 focus:outline-none ${
              'bg-field text-ink border-line-strong'
            }`}
          />
        </div>

        {/* Opacity */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="opacity-60">{t('inspector.opacity')}</span>
            <span className="font-mono font-bold text-teal-500">
              {Math.round((selectedBg.opacity ?? 0.5) * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={selectedBg.opacity ?? 0.5}
            onChange={(e) => updateBackgroundImage(selectedBg.id, { opacity: parseFloat(e.target.value) })}
            className="w-full accent-teal-500 cursor-pointer"
          />
        </div>

        {/* Position & Size */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor={`${fieldId}-x`} className={`block mb-1 text-ink-muted`}>X</label>
            <input id={`${fieldId}-x`}
              type="number"
              value={Math.round(selectedBg.x)}
              onChange={(e) => updateBackgroundImage(selectedBg.id, { x: Number(e.target.value) })}
              className={`w-full border rounded-lg p-2 focus:border-teal-500 ${
                'bg-field text-ink border-line-strong'
              }`}
            />
          </div>
          <div>
            <label htmlFor={`${fieldId}-y`} className={`block mb-1 text-ink-muted`}>Y</label>
            <input id={`${fieldId}-y`}
              type="number"
              value={Math.round(selectedBg.y)}
              onChange={(e) => updateBackgroundImage(selectedBg.id, { y: Number(e.target.value) })}
              className={`w-full border rounded-lg p-2 focus:border-teal-500 ${
                'bg-field text-ink border-line-strong'
              }`}
            />
          </div>
          <div>
            <label htmlFor={`${fieldId}-width`} className={`block mb-1 text-ink-muted`}>{t('inspector.width')}</label>
            <input id={`${fieldId}-width`}
              type="number"
              value={Math.round(selectedBg.width)}
              onChange={(e) => updateBackgroundImage(selectedBg.id, { width: Number(e.target.value) })}
              className={`w-full border rounded-lg p-2 focus:border-teal-500 ${
                'bg-field text-ink border-line-strong'
              }`}
            />
          </div>
          <div>
            <label htmlFor={`${fieldId}-height`} className={`block mb-1 text-ink-muted`}>{t('inspector.height')}</label>
            <input id={`${fieldId}-height`}
              type="number"
              value={Math.round(selectedBg.height)}
              onChange={(e) => updateBackgroundImage(selectedBg.id, { height: Number(e.target.value) })}
              className={`w-full border rounded-lg p-2 focus:border-teal-500 ${
                'bg-field text-ink border-line-strong'
              }`}
            />
          </div>
        </div>

        <div className={`rounded-xl border p-3 space-y-2 ${
          'bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-900/70'
        }`}>
          <div className="flex items-start gap-2">
            <Ruler className="w-4 h-4 text-orange-500 mt-0.5 flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold">{t('inspector.setImageScaleFromAKnownDistance')}</div>
              <p className="text-[10px] opacity-65 mt-0.5">
                {t('inspector.markBothEndsOfAPrintedScale')}
              </p>
            </div>
          </div>
          {selectedBg.calibration && (
            <div className={`text-[10px] rounded-md px-2 py-1.5 bg-white/80 dark:bg-slate-950/50`}>
              {t('inspector.calibratedFromLengthunitImageResizedFactor', { length: selectedBg.calibration.realLength, unit: selectedBg.calibration.unit, factor: selectedBg.calibration.appliedScaleFactor.toFixed(3) })}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              if (calibratingBackgroundId === selectedBg.id) cancelBackgroundCalibration();
              else if (selectedBg.id) startBackgroundCalibration(selectedBg.id);
            }}
            className={`w-full py-2 rounded-lg text-[11px] font-bold border transition-colors ${
              calibratingBackgroundId === selectedBg.id
                ? 'bg-slate-700 text-white border-slate-600'
                : 'bg-orange-500 hover:bg-orange-400 text-slate-950 border-orange-400'
            }`}
          >
            {calibratingBackgroundId === selectedBg.id ? t('inspector.cancelScaleCalibration') : selectedBg.calibration ? t('inspector.recalibrateScale') : t('inspector.calibrateScale')}
          </button>
        </div>

        {/* Visibility / Lock */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => updateBackgroundImage(selectedBg.id, { visible: !selectedBg.visible })}
            aria-pressed={selectedBg.visible}
            className={`py-2 text-[11px] font-semibold rounded-lg border flex items-center justify-center gap-1.5 transition-colors ${
              selectedBg.visible
                ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-300 dark:border-teal-800'
                : 'bg-surface-muted text-ink-muted border-line-strong'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {selectedBg.visible ? t('inspector.visible') : t('inspector.hidden')}
          </button>
          <button
            onClick={() => updateBackgroundImage(selectedBg.id, { locked: !selectedBg.locked })}
            title={selectedBg.locked ? t('inspector.unlockAllowMovingResizing') : t('inspector.lockPreventAccidentalMoves')}
            aria-pressed={selectedBg.locked}
            className={`py-2 text-[11px] font-semibold rounded-lg border flex items-center justify-center gap-1.5 transition-colors ${
              selectedBg.locked
                ? 'bg-warn-soft text-warn border-amber-300 dark:border-amber-800'
                : 'bg-surface-muted text-ink-muted border-line-strong'
            }`}
          >
            {selectedBg.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {selectedBg.locked ? t('inspector.locked') : t('inspector.unlocked')}
          </button>
        </div>

        {/* Delete */}
        <button
          onClick={() => {
            removeBackgroundImage(selectedBg.id);
            setSelectedBackgroundId(null);
          }}
          className={`w-full py-2 text-[11px] font-semibold rounded-lg border flex items-center justify-center gap-1.5 transition-colors ${
            isLight
              ? 'bg-red-50 text-red-600 border-red-300 hover:bg-red-100'
              : 'bg-red-950/30 text-red-400 border-red-900 hover:bg-red-950/60'
          }`}
        >
          <Trash2 className="w-3.5 h-3.5" />
          {t('inspector.deleteImage')}
        </button>

        <p className={`text-[10px] italic text-ink-subtle`}>
          {t('inspector.dragTheImageOnTheCanvasTo', { key: 'Delete' })}
        </p>
      </div>
    );
  }

  if (selectedElementIds.length === 0) {
    // Show Scene / Setup Meta Inspector
    return (
      <div
        id="inspector-panel-empty"
        className={`flex flex-col h-full text-xs p-4 space-y-4 select-none overflow-y-auto ${
          'bg-surface text-ink'
        }`}
      >
        {/* Nothing is selected, so this is the plan/scene settings view rather
            than an element inspector. The two are named apart on purpose:
            "inspector" means the selected element, everything here applies to
            the whole plan, scene or project. */}
        <PlanSettingsHeader>
          <AssembliesPanel />
          {/* Rubric 1: Scene & Environment */}
          <RubricSection
            persistKey="inspectorpanel.scene-environment"
            title={t('inspector.sceneEnvironment')}
            icon={<Sliders className="w-3.5 h-3.5 text-accent-ink" />}
            badge={
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/10 text-accent-ink font-semibold">
                {t('inspector.sceneNumber', { number: activeSetup.sceneNumber })}
              </span>
            }
            defaultOpen={true}
            isLight={isLight}
          >
            <div>
              <label htmlFor={`${fieldId}-scene-setup-name`} className={`block mb-1 font-medium text-ink-muted`}>{t('inspector.sceneSetupName')}</label>
              <input id={`${fieldId}-scene-setup-name`}
                type="text"
                value={activeSetup.name}
                onChange={(e) => updateSetupMeta({ name: e.target.value })}
                className={`w-full border rounded-lg p-2 focus:border-sky-500 focus:outline-none ${
                  'bg-field text-ink border-line-strong'
                }`}
              />
            </div>

            {/* The screenplay scene this plan is for (domain/script/setupLink).
                Linked plans follow their scene's number and heading. */}
            {(project.scriptScenes?.length ?? 0) > 0 && (
              <div>
                <label htmlFor={`${fieldId}-script-scene`} className={`block mb-1 text-ink-muted`}>{t('inspector.scriptScene')}</label>
                <select
                  id={`${fieldId}-script-scene`}
                  value={linkedScene?.id ?? NOT_IN_SCRIPT}
                  onChange={(e) =>
                    runCommand(linkSetupToSceneCommand, {
                      setupId: activeSetup.id,
                      sceneId: e.target.value === NOT_IN_SCRIPT ? null : e.target.value,
                    }, { domain: 'script' })
                  }
                  className={`w-full border rounded-lg p-2 focus:border-sky-500 bg-field text-ink border-line-strong`}
                >
                  <option value={NOT_IN_SCRIPT}>{t('inspector.notInTheScript')}</option>
                  {(project.scriptScenes ?? []).filter((scene) => !scene.omitted || scene.id === linkedScene?.id).map((scene) => (
                    <option key={scene.id} value={scene.id}>
                      {scene.sceneNumber}. {scene.heading}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-ink-muted">
                  {linkedScene
                    ? t('inspector.followsTheSceneItsNumberAndHeading')
                    : t('inspector.linkItAndThePlanFollowsThe')}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor={`${fieldId}-scene-setup-number`} className={`block mb-1 text-ink-muted`}>{t('inspector.sceneSetupNumber')}</label>
                <input id={`${fieldId}-scene-setup-number`}
                  type="text"
                  value={activeSetup.sceneNumber}
                  onChange={(e) => updateSetupMeta({ sceneNumber: e.target.value })}
                  readOnly={!!linkedScene}
                  title={linkedScene ? t('inspector.numberedByTheScriptSceneThisPlan') : undefined}
                  className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                    'bg-field text-ink border-line-strong'
                  } ${linkedScene ? 'opacity-70' : ''}`}
                />
              </div>
              <div>
                <label htmlFor={`${fieldId}-script-page`} className={`block mb-1 text-ink-muted`}>{t('inspector.scriptPage')}</label>
                <input id={`${fieldId}-script-page`}
                  type="text"
                  value={activeSetup.scriptPage || ''}
                  onChange={(e) => updateSetupMeta({ scriptPage: e.target.value })}
                  placeholder={t('inspector.eGP1214')}
                  className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                    'bg-field text-ink border-line-strong'
                  }`}
                />
              </div>
            </div>

            <div>
              <label htmlFor={`${fieldId}-scene-location-slugline`} className={`block mb-1 text-ink-muted`}>{t('inspector.sceneLocationSlugline')}</label>
              <input id={`${fieldId}-scene-location-slugline`}
                type="text"
                value={activeSetup.location}
                onChange={(e) => updateSetupMeta({ location: e.target.value })}
                placeholder={t('inspector.eGINTLIVINGROOMNIGHT')}
                className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                  'bg-field text-ink border-line-strong'
                }`}
              />
            </div>

            <div>
              <label htmlFor={`${fieldId}-lighting-time-of-day`} className={`block mb-1 text-ink-muted`}>{t('inspector.lightingTimeOfDay')}</label>
              <select id={`${fieldId}-lighting-time-of-day`}
                value={activeSetup.timeOfDay}
                onChange={(e) =>
                  updateSetupMeta({
                    timeOfDay: parseOption(TIME_OF_DAY_VALUES, e.target.value, activeSetup.timeOfDay),
                  })
                }
                className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                  'bg-field text-ink border-line-strong'
                }`}
              >
                <option value="Day INT">{t('inspector.dayINTInteriorDaylight')}</option>
                <option value="Night INT">{t('inspector.nightINTInteriorNight')}</option>
                <option value="Day EXT">{t('inspector.dayEXTExteriorSun')}</option>
                <option value="Night EXT">{t('inspector.nightEXTExteriorNight')}</option>
              </select>
            </div>

            {/* Project Aspect Ratio (also frames storyboards) */}
            <div>
              <label htmlFor={`${fieldId}-project-aspect-ratio`} className={`block mb-1 font-medium text-ink-muted`}>
                {t('inspector.projectAspectRatio')}
              </label>
              <select id={`${fieldId}-project-aspect-ratio`}
                value={activeSetup.aspectRatio || '16:9'}
                onChange={(e) =>
                  updateSetupMeta({
                    aspectRatio: parseOptionFrom(
                      ASPECT_RATIOS,
                      e.target.value,
                      activeSetup.aspectRatio || '16:9',
                    ),
                  })
                }
                className={`w-full border rounded-lg p-2 focus:border-violet-500 ${
                  'bg-field text-ink border-line-strong'
                }`}
              >
                {ASPECT_RATIOS.map((ar) => (
                  <option key={ar.value} value={ar.value}>
                    {ASPECT_LABEL_KEYS[ar.label] ? t(ASPECT_LABEL_KEYS[ar.label]) : ar.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Measurement / Grid Units */}
            <div>
              <span id={`${fieldId}-measurement-units-group`} className={`block mb-1 font-medium text-ink-muted`}>
                {t('inspector.measurementUnits')}
              </span>
              <div role="group" aria-labelledby={`${fieldId}-measurement-units-group`} className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setGridSettings({
                      unit: 'm',
                      pixelsPerUnit: 30,
                    })
                  }
                  aria-pressed={(activeSetup.gridSettings?.unit || 'm') === 'm'}
                  className={`py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center justify-center gap-1.5 ${
                    (activeSetup.gridSettings?.unit || 'm') === 'm'
                      ? 'bg-accent text-white border-transparent shadow-sm'
                      : 'bg-field text-ink-soft border-line hover:bg-surface-hover'
                  }`}
                >
                  <span>{t('inspector.metersM')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGridSettings({
                      unit: 'ft',
                      pixelsPerUnit: 25,
                    })
                  }
                  aria-pressed={activeSetup.gridSettings?.unit === 'ft'}
                  className={`py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center justify-center gap-1.5 ${
                    activeSetup.gridSettings?.unit === 'ft'
                      ? 'bg-accent text-white border-transparent shadow-sm'
                      : 'bg-field text-ink-soft border-line hover:bg-surface-hover'
                  }`}
                >
                  <span>{t('inspector.feetFt')}</span>
                </button>
              </div>
            </div>
          </RubricSection>

          {/* Rubric 1b: Location link (plan §4.13, §13 master plans) */}
          <RubricSection
            persistKey="inspectorpanel.location"
            title={t('inspector.location')}
            icon={<MapPin className="w-3.5 h-3.5 text-accent-ink" />}
            badge={
              assignedLocation ? (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-ok font-semibold truncate max-w-[110px]">
                  {assignedLocation.name}
                </span>
              ) : undefined
            }
            defaultOpen={false}
            isLight={isLight}
          >
            <div>
              <span className={`block mb-1 text-ink-muted`}>
                {t('inspector.linkedLocation')}
              </span>
              {(project.locations ?? []).length === 0 ? (
                <p className={`text-[11px] italic mb-1 text-ink-subtle`}>
                  {t('inspector.noLocationsDefinedYetAddSomeIn')}
                </p>
              ) : null}
              <select
                value={activeSetup.locationId ?? ''}
                onChange={(e) => assignSetupLocation(e.target.value)}
                className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                  'bg-field text-ink border-line-strong'
                }`}
              >
                <option value="">{t('inspector.none2')}</option>
                {(project.locations ?? []).map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </div>

            {assignedLocation && !isThisSetupTheMaster && (
              <button
                type="button"
                onClick={makeThisSetupMasterPlan}
                title={t('inspector.declareThisSceneSetupAsTheReusable')}
                className={`w-full py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  isLight
                    ? 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                    : 'border-emerald-700 text-emerald-300 hover:bg-emerald-900/30'
                }`}
              >
                {t('inspector.makeThisSetupTheMasterPlan')}
              </button>
            )}

            {assignedLocation && isThisSetupTheMaster && (
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[11px] flex items-center gap-1 min-w-0 ${
                  'text-ok'
                }`}>
                  <Crosshair className="w-3 h-3 flex-shrink-0" />
                  {t('inspector.thisIsTheMasterPlanForName', { name: assignedLocation.name })}
                </span>
                <button
                  type="button"
                  onClick={unsetMasterPlan}
                  title={t('inspector.stopBeingTheMasterPlanKeepsThis')}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors flex-shrink-0 ${
                    isLight
                      ? 'border-slate-300 text-slate-600 hover:bg-slate-200/70'
                      : 'border-slate-700 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {t('inspector.unset')}
                </button>
              </div>
            )}

            {assignedLocation && masterSetupForLocation && masterSetupForLocation.id !== activeSetup.id && (
              <div className={`rounded-lg border p-2 space-y-1.5 ${
                'bg-field border-line-strong'
              }`}>
                <p className={`text-[11px] text-ink-muted`}>
                  {t('inspector.masterPlanForThisLocationName', { name: masterSetupForLocation.name })}
                </p>
                <div className="flex gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setActiveSetupId(masterSetupForLocation.id)}
                    title={t('inspector.switchToTheMasterPlanSetup')}
                    className={`flex-1 px-2 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      isLight
                        ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                        : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {t('inspector.openMasterPlan')}
                  </button>
                  <button
                    type="button"
                    onClick={insertCopyOfMasterElements}
                    title={t('inspector.copyTheMasterPlanSFloorPlan')}
                    className={`flex-1 px-2 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                      isLight
                        ? 'bg-accent hover:bg-accent-hover text-white'
                        : 'bg-accent hover:bg-accent-hover text-white'
                    }`}
                  >
                    {t('inspector.insertCopyOfMasterElements')}
                  </button>
                </div>
                <p className={`text-[10px] italic text-ink-subtle`}>
                  {t('inspector.copiesCurrentStateFutureEditsStayIndependent')}
                </p>
              </div>
            )}
          </RubricSection>

          {/* Rubric 2: Production Info */}
          <RubricSection
            persistKey="inspectorpanel.production-details-whole-project"
            title={t('inspector.productionDetailsWholeProject')}
            icon={<Film className="w-3.5 h-3.5 text-accent-ink" />}
            badge={
              project.title ? (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-500/10 opacity-75 truncate max-w-[100px]">
                  {project.title}
                </span>
              ) : undefined
            }
            defaultOpen={false}
            isLight={isLight}
          >
            <div>
              <label htmlFor={`${fieldId}-project-title`} className={`block mb-1 text-ink-muted`}>{t('inspector.projectTitle')}</label>
              <input id={`${fieldId}-project-title`}
                type="text"
                value={project.title}
                onChange={(e) => runCommand(updateProductionDetailsCommand, { updates: { title: e.target.value } }, { domain: 'project' })}
                className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                  'bg-field text-ink border-line-strong'
                }`}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor={`${fieldId}-director`} className={`block mb-1 text-ink-muted`}>{t('inspector.director')}</label>
                <input id={`${fieldId}-director`}
                  type="text"
                  list="crew-name-options"
                  value={project.director}
                  placeholder={t('inspector.eGJaneDoe')}
                  onChange={(e) => runCommand(updateProductionDetailsCommand, { updates: { director: e.target.value } }, { domain: 'project' })}
                  className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                    'bg-field text-ink border-line-strong'
                  }`}
                />
              </div>
              <div>
                <label htmlFor={`${fieldId}-cinematographer-dp`} className={`block mb-1 text-ink-muted`}>{t('inspector.cinematographerDP')}</label>
                <input id={`${fieldId}-cinematographer-dp`}
                  type="text"
                  list="crew-name-options"
                  value={project.cinematographer}
                  placeholder={t('inspector.eGJohnSmith')}
                  onChange={(e) => runCommand(updateProductionDetailsCommand, { updates: { cinematographer: e.target.value } }, { domain: 'project' })}
                  className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                    'bg-field text-ink border-line-strong'
                  }`}
                />
              </div>
            </div>
            {/* Same two fields the Crew page assigns by role; typing a name here
                stays valid even with no crew list (plan rule 13). */}
            <datalist id="crew-name-options">
              {(project.people ?? []).map((person) => (
                <option key={person.id} value={person.displayName} />
              ))}
            </datalist>
            <p className={`text-[10px] text-ink-muted`}>
              {t('inspector.assignTheseByRoleWithPhoneEmail')}
            </p>
            {/* Paperwork language. Deliberately here and not in the app's own
                language switch: the interface follows the reader, the call
                sheet follows the production, and a German AD can be shooting
                an English-language co-production. */}
            {/* Shown while paperwork-language switching is on — and always
                for a project already printing in another language, so it can
                be switched back even if the switch is turned off again. */}
            {(LANGUAGE_SWITCHING_ENABLED || (project.documentLanguage ?? 'en') !== 'en') && <div>
              <label htmlFor={`${fieldId}-document-language`} className={`block mb-1 text-ink-muted`}>{t('inspector.paperworkLanguage')}</label>
              <select id={`${fieldId}-document-language`}
                value={project.documentLanguage ?? 'en'}
                onChange={(e) => runCommand(setDocumentLanguageCommand, { language: e.target.value as DocumentLanguage }, { domain: 'project' })}
                className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                  'bg-field text-ink border-line-strong'
                }`}
              >
                {DOCUMENT_LANGUAGES.map((language) => (
                  <option key={language} value={language}>{DOCUMENT_LANGUAGE_LABELS[language]}</option>
                ))}
              </select>
              <p className={`text-[10px] mt-1 text-ink-muted`}>
                {t('inspector.callSheetsPrintInThisLanguageFor')}
              </p>
            </div>}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor={`${fieldId}-production-company`} className={`block mb-1 text-ink-muted`}>{t('inspector.productionCompany')}</label>
                <input id={`${fieldId}-production-company`}
                  type="text"
                  value={project.productionCompany || ''}
                  placeholder={t('inspector.eGStudioFilms')}
                  onChange={(e) => runCommand(updateProductionDetailsCommand, { updates: { productionCompany: e.target.value } }, { domain: 'project' })}
                  className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                    'bg-field text-ink border-line-strong'
                  }`}
                />
              </div>
              <div>
                <label htmlFor={`${fieldId}-date`} className={`block mb-1 text-ink-muted`}>{t('inspector.date')}</label>
                <input id={`${fieldId}-date`}
                  type="text"
                  value={project.date}
                  placeholder="YYYY-MM-DD"
                  onChange={(e) => runCommand(updateProductionDetailsCommand, { updates: { date: e.target.value } }, { domain: 'project' })}
                  className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                    'bg-field text-ink border-line-strong'
                  }`}
                />
              </div>
            </div>
            {/* Production logo (mirrored with Schedule → Call sheets) */}
            <div>
              <span id={`${fieldId}-production-logo-group`} className={`block mb-1 text-ink-muted`}>{t('inspector.productionLogo')}</span>
              <div role="group" aria-labelledby={`${fieldId}-production-logo-group`} className="flex items-center gap-2">
                <div
                  className={`w-16 h-12 rounded-lg border flex items-center justify-center overflow-hidden flex-shrink-0 ${
                    'bg-field border-line-strong'
                  }`}
                >
                  {project.logo ? (
                    <ProjectImage imageRef={project.logo} alt={t('inspector.productionLogo2')} className="max-w-full max-h-full object-contain" />
                  ) : (
                    <ImagePlus className="w-4 h-4 opacity-40" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        loadLogoFile(file)
                          .then(({ ref, name }) => runCommand(updateProductionDetailsCommand, { updates: { logo: ref, logoName: name } }, { domain: 'project' }))
                          .catch(() => { void notice({ title: t('inspector.logoUnreadable'), message: t('inspector.couldNotLoadThatImageAsA') }); });
                      }
                      e.target.value = '';
                    }}
                  />
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => logoInputRef.current?.click()}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-semibold ${
                        'border-line-strong hover:bg-surface-hover'
                      }`}
                    >
                      {project.logo ? t('inspector.replaceLogo') : t('inspector.uploadLogo')}
                    </button>
                    {project.logo && (
                      <button
                        onClick={() => runCommand(updateProductionDetailsCommand, { updates: { logo: undefined, logoName: undefined } }, { domain: 'project' })}
                        className="px-2 py-1 rounded-lg border border-rose-500/50 text-rose-500 text-[11px] font-semibold"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className={`text-[10px] truncate text-ink-subtle`}>
                    {project.logoName || t('inspector.pngWithTransparencyWorksBest')}
                  </p>
                </div>
              </div>
            </div>
            {/* Company contact block (same canonical fields as the call-sheet workspace) */}
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2">
                <label htmlFor={`${fieldId}-company-address`} className={`block mb-1 text-ink-muted`}>{t('inspector.companyAddress')}</label>
                <input id={`${fieldId}-company-address`}
                  type="text"
                  value={project.productionCompanyInfo?.address || ''}
                  placeholder={t('inspector.streetCity')}
                  onChange={(e) =>
                    runCommand(updateProductionDetailsCommand, { updates: { productionCompanyInfo: { address: e.target.value || undefined } } }, { domain: 'project' })
                  }
                  className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                    'bg-field text-ink border-line-strong'
                  }`}
                />
              </div>
              <div>
                <label htmlFor={`${fieldId}-company-phone`} className={`block mb-1 text-ink-muted`}>{t('inspector.companyPhone')}</label>
                <input id={`${fieldId}-company-phone`}
                  type="text"
                  value={project.productionCompanyInfo?.phone || ''}
                  placeholder="+49 …"
                  onChange={(e) =>
                    runCommand(updateProductionDetailsCommand, { updates: { productionCompanyInfo: { phone: e.target.value || undefined } } }, { domain: 'project' })
                  }
                  className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                    'bg-field text-ink border-line-strong'
                  }`}
                />
              </div>
              <div>
                <label htmlFor={`${fieldId}-company-email`} className={`block mb-1 text-ink-muted`}>{t('inspector.companyEmail')}</label>
                <input id={`${fieldId}-company-email`}
                  type="text"
                  value={project.productionCompanyInfo?.email || ''}
                  placeholder="office@studio.example"
                  onChange={(e) =>
                    runCommand(updateProductionDetailsCommand, { updates: { productionCompanyInfo: { email: e.target.value || undefined } } }, { domain: 'project' })
                  }
                  className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                    'bg-field text-ink border-line-strong'
                  }`}
                />
              </div>
              <div className="col-span-2">
                <label htmlFor={`${fieldId}-company-website`} className={`block mb-1 text-ink-muted`}>{t('inspector.companyWebsite')}</label>
                <input id={`${fieldId}-company-website`}
                  type="text"
                  value={project.productionCompanyInfo?.website || ''}
                  placeholder="https://…"
                  onChange={(e) =>
                    runCommand(updateProductionDetailsCommand, { updates: { productionCompanyInfo: { website: e.target.value || undefined } } }, { domain: 'project' })
                  }
                  className={`w-full border rounded-lg p-2 focus:border-sky-500 ${
                    'bg-field text-ink border-line-strong'
                  }`}
                />
              </div>
            </div>
            <p className={`text-[10px] italic text-ink-subtle`}>
              {t('inspector.theseDetailsAlsoAppearOnEveryCall', { path: t('inspector.scheduleCallSheetsProductionCompany') })}
            </p>
          </RubricSection>

          {/* Rubric 3: Display & Labels */}
          {/* Sun & time of day (plan §37). Needs the scene's location pin;
              without one there is nothing to compute from and we say so
              rather than guessing a position. */}
          <RubricSection
            persistKey="inspectorpanel.sun-time-of-day"
            title={t('inspector.sunTimeOfDay')}
            icon={<Sun className="w-3.5 h-3.5 text-warn" />}
            badge={
              sunReadout ? (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-warn font-bold">
                  {sunReadout}
                </span>
              ) : undefined
            }
            defaultOpen={false}
            isLight={isLight}
          >
            {!sunLocation ? (
              <p className="text-[10px] opacity-60 leading-snug">
                {t('inspector.linkThisSceneToALocationAnd')}
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="opacity-60">{t('inspector.showSunCompassOnThePlan')}</span>
                  <PillToggle
                    on={!!activeSetup.sunSettings?.enabled}
                    onClick={() =>
                      patchSunSettings({ enabled: !activeSetup.sunSettings?.enabled })
                    }
                    label={activeSetup.sunSettings?.enabled ? t('inspector.on') : t('inspector.off')}
                    isLight={isLight}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor={`${fieldId}-date-2`} className="opacity-60 block mb-1">{t('inspector.date')}</label>
                    <input id={`${fieldId}-date-2`}
                      type="date"
                      value={activeSetup.sunSettings?.date ?? project.date ?? ''}
                      onChange={(e) => patchSunSettings({ date: e.target.value || undefined })}
                      className={`w-full border rounded p-1.5 text-xs ${
                        'bg-field text-ink border-line-strong'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="opacity-60 block mb-1">
                      {t('inspector.timeTime', { time: formatMinutesOfDay(activeSetup.sunSettings?.timeMinutes ?? 720) })}
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={1439}
                      step={5}
                      value={activeSetup.sunSettings?.timeMinutes ?? 720}
                      onChange={(e) => patchSunSettings({ timeMinutes: Number(e.target.value) })}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="opacity-60 block mb-1">
                    {t('inspector.planNorthDegreesFromScreenUp', { degrees: Math.round(activeSetup.sunSettings?.planNorthDeg ?? 0) })}
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={359}
                    step={1}
                    value={Math.round(activeSetup.sunSettings?.planNorthDeg ?? 0)}
                    onChange={(e) => patchSunSettings({ planNorthDeg: Number(e.target.value) })}
                    className="w-full accent-sky-500 cursor-pointer"
                  />
                  <p className="opacity-50 text-[10px] mt-0.5">
                    {t('inspector.aFloorPlanIsDrawnToFit')}
                  </p>
                </div>

                {sunDayTimes && (
                  <div
                    className={`text-[10px] rounded-lg border p-2.5 space-y-0.5 leading-relaxed ${
                      'bg-warn-soft text-amber-900 dark:text-amber-100 border-amber-200 dark:border-amber-900/60'
                    }`}
                  >
                    {sunDayTimes.polarNight ? (
                      <p>{t('inspector.theSunDoesNotRiseOnThis')}</p>
                    ) : sunDayTimes.midnightSun ? (
                      <p>{t('inspector.theSunDoesNotSetOnThis')}</p>
                    ) : (
                      <>
                        <p>
                          {t('inspector.sunriseSunriseSolarNoonNoonSunsetSunset', { sunrise: formatSunTime(sunDayTimes.sunrise, sunZoneId), noon: formatSunTime(sunDayTimes.solarNoon, sunZoneId), sunset: formatSunTime(sunDayTimes.sunset, sunZoneId) })}
                        </p>
                        <p className="opacity-80">
                          {t('inspector.goldenHourMorningStartMorningEndAndEveningStartEveningEn', { morningStart: formatSunTime(sunDayTimes.sunrise, sunZoneId), morningEnd: formatSunTime(sunDayTimes.goldenHourMorningEnd, sunZoneId), eveningStart: formatSunTime(sunDayTimes.goldenHourEveningStart, sunZoneId), eveningEnd: formatSunTime(sunDayTimes.sunset, sunZoneId) })}
                        </p>
                        <p className="opacity-80">
                          {t('inspector.civilTwilightFromDawnToDusk', { dawn: formatSunTime(sunDayTimes.civilDawn, sunZoneId), dusk: formatSunTime(sunDayTimes.civilDusk, sunZoneId) })}
                        </p>
                      </>
                    )}
                    <p className="opacity-70 pt-1">
                      {t('inspector.calculatedForNameTimesInZonenotePlanning', { name: sunLocation.name, zone: sunZoneId ?? '', note: sunPlan?.timeZone.origin !== 'requested' ? t('inspector.thisMachineSZoneBecauseTheLocation') : '' })}
                    </p>
                  </div>
                )}
              </>
            )}
          </RubricSection>

          <RubricSection
            persistKey="inspectorpanel.display-labels"
            title={t('inspector.displayLabels')}
            icon={<Tags className="w-3.5 h-3.5 text-violet-500" />}
            defaultOpen={false}
            isLight={isLight}
          >
            {/* Master toggle */}
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold">{t('inspector.showAllLabels')}</span>
              <button
                onClick={() => updateDisplaySettings({ showLabels: !displaySettings.showLabels })}
                title={t('inspector.showAllLabels')}
                aria-label={t('inspector.showAllLabels')}
                aria-pressed={displaySettings.showLabels}
                className={`relative w-10 h-5 rounded-full transition-colors ${
                  displaySettings.showLabels ? 'bg-teal-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${
                    displaySettings.showLabels ? 'left-5' : 'left-0.5'
                  }`}
                />
              </button>
            </div>

            {/* Size & opacity */}
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="opacity-60">{t('inspector.labelSize')}</span>
                <span className="font-mono font-bold text-teal-500">
                  {Math.round(displaySettings.labelScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                value={displaySettings.labelScale}
                onChange={(e) => updateDisplaySettings({ labelScale: parseFloat(e.target.value) })}
                className="w-full accent-teal-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="opacity-60">{t('inspector.labelTransparency')}</span>
                <span className="font-mono font-bold text-teal-500">
                  {Math.round((1 - displaySettings.labelOpacity) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={displaySettings.labelOpacity}
                onChange={(e) => updateDisplaySettings({ labelOpacity: parseFloat(e.target.value) })}
                className="w-full accent-teal-500 cursor-pointer"
              />
            </div>

            {/* Per-type label size (multiplies the global Label size) */}
            {(() => {
              const scale = displaySettings.labelCategoryScale ?? {};
              const rows: Array<{ key: keyof NonNullable<DisplaySettings['labelCategoryScale']>; label: string }> = [
                { key: 'actors', label: t('inspector.actorLabels') },
                { key: 'cameras', label: t('inspector.cameraLabels') },
                { key: 'lights', label: t('inspector.lightLabels') },
                { key: 'props', label: t('inspector.propLabels') },
                { key: 'tracks', label: t('inspector.trackLabels') },
                { key: 'cables', label: t('inspector.cableLabels') },
                { key: 'measurements', label: t('inspector.measurements') },
              ];
              return (
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-50 block mb-1.5">
                    {t('inspector.sizePerLabelType')}
                  </span>
                  <div className="space-y-1.5">
                    {rows.map(({ key, label }) => {
                      const value = scale[key] ?? 1;
                      return (
                        <div key={label} className="flex items-center gap-2">
                          <span className="text-[11px] opacity-60 w-[92px] shrink-0">{label}</span>
                          <input
                            type="range"
                            min={0.5}
                            max={2}
                            step={0.05}
                            value={value}
                            onChange={(e) =>
                              updateDisplaySettings({
                                labelCategoryScale: {
                                  ...(displaySettings.labelCategoryScale ?? {}),
                                  [key]: parseFloat(e.target.value),
                                },
                              })
                            }
                            className="flex-1 accent-sky-500 cursor-pointer"
                          />
                          <span className="font-mono text-[10px] font-bold text-accent-ink w-8 text-right">
                            {Math.round(value * 100)}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Per-category visibility */}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-50 block mb-1.5">
                {t('inspector.showLabelsFor')}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <PillToggle on={displaySettings.showActorLabels} onClick={() => updateDisplaySettings({ showActorLabels: !displaySettings.showActorLabels })} label={t('inspector.actors')} isLight={isLight} />
                <PillToggle on={displaySettings.showCharacterNames !== false} onClick={() => updateDisplaySettings({ showCharacterNames: displaySettings.showCharacterNames === false })} label={t('inspector.characterNames')} isLight={isLight} />
                <PillToggle on={displaySettings.showCameraLabels} onClick={() => updateDisplaySettings({ showCameraLabels: !displaySettings.showCameraLabels })} label={t('inspector.cameras')} isLight={isLight} />
                <PillToggle on={displaySettings.showPropLabels} onClick={() => updateDisplaySettings({ showPropLabels: !displaySettings.showPropLabels })} label={t('tool.props')} isLight={isLight} />
                <PillToggle on={displaySettings.showTrackLabels} onClick={() => updateDisplaySettings({ showTrackLabels: !displaySettings.showTrackLabels })} label={t('inspector.tracks')} isLight={isLight} />
                <PillToggle on={displaySettings.showLightLabels} onClick={() => updateDisplaySettings({ showLightLabels: !displaySettings.showLightLabels })} label={t('inspector.lights')} isLight={isLight} />
                <PillToggle on={displaySettings.showLightNameLabels} onClick={() => updateDisplaySettings({ showLightNameLabels: !displaySettings.showLightNameLabels })} label={t('inspector.lightNames')} isLight={isLight} />
                <PillToggle on={displaySettings.showMeasurementLabels} onClick={() => updateDisplaySettings({ showMeasurementLabels: !displaySettings.showMeasurementLabels })} label={t('inspector.measurements')} isLight={isLight} />
              </div>
            </div>
          </RubricSection>

          {/* Rubric 4: Camera & Light HUD Badge Info */}
          <RubricSection
            persistKey="inspectorpanel.camera-light-hud-details"
            title={t('inspector.cameraLightHUDDetails')}
            icon={<Tv className="w-3.5 h-3.5 text-accent-ink" />}
            defaultOpen={false}
            isLight={isLight}
          >
            {/* Shot info shown on camera labels */}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-50 block mb-1.5">
                {t('inspector.cameraBadgeHUD')}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                <PillToggle on={displaySettings.showShotNumberOnCamera} onClick={() => updateDisplaySettings({ showShotNumberOnCamera: !displaySettings.showShotNumberOnCamera })} label={t('inspector.shot')} isLight={isLight} />
                <PillToggle on={displaySettings.showShotSizeOnCamera} onClick={() => updateDisplaySettings({ showShotSizeOnCamera: !displaySettings.showShotSizeOnCamera })} label={t('inspector.shotSize')} isLight={isLight} />
                <PillToggle on={displaySettings.showShotLensOnCamera} onClick={() => updateDisplaySettings({ showShotLensOnCamera: !displaySettings.showShotLensOnCamera })} label={t('inspector.lens')} isLight={isLight} />
                <PillToggle on={displaySettings.showShotAngleOnCamera} onClick={() => updateDisplaySettings({ showShotAngleOnCamera: !displaySettings.showShotAngleOnCamera })} label={t('inspector.angle')} isLight={isLight} />
              </div>
            </div>

            {/* Light info shown on light labels */}
            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-50 block mb-1.5">
                {t('inspector.lightBadgeHUD')}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <PillToggle
                  on={displaySettings.showLightRoleLabels !== false}
                  onClick={() => updateDisplaySettings({ showLightRoleLabels: !(displaySettings.showLightRoleLabels !== false) })}
                  label={t('inspector.functionRole')}
                  isLight={isLight}
                />
                <PillToggle
                  on={displaySettings.showLightNameLabels !== false}
                  onClick={() => updateDisplaySettings({ showLightNameLabels: !(displaySettings.showLightNameLabels !== false) })}
                  label={t('inspector.nameModel')}
                  isLight={isLight}
                />
                <PillToggle
                  on={displaySettings.showLightKelvinLabels === true}
                  onClick={() => updateDisplaySettings({ showLightKelvinLabels: !(displaySettings.showLightKelvinLabels === true) })}
                  label={t('inspector.colorTempK')}
                  isLight={isLight}
                />
                <PillToggle
                  on={displaySettings.showLightIntensityLabels === true}
                  onClick={() => updateDisplaySettings({ showLightIntensityLabels: !(displaySettings.showLightIntensityLabels === true) })}
                  label={t('view.dimLevel')}
                  isLight={isLight}
                />
              </div>
            </div>
          </RubricSection>

          {/* Rubric 5: Label Colors & Opacity */}
          <RubricSection
            persistKey="inspectorpanel.label-colors-opacity"
            title={t('inspector.labelColorsOpacity')}
            icon={<Palette className="w-3.5 h-3.5 text-warn" />}
            defaultOpen={false}
            isLight={isLight}
          >
            <div className="space-y-1">
              <ColorField
                label={t('inspector.actors')}
                value={displaySettings.actorLabelColor}
                opacity={displaySettings.labelCategoryOpacity?.actors ?? 1}
                onChange={(c) => updateDisplaySettings({ actorLabelColor: c })}
                onOpacityChange={(op) =>
                  updateDisplaySettings({
                    labelCategoryOpacity: {
                      ...displaySettings.labelCategoryOpacity,
                      actors: op,
                    },
                  })
                }
                isLight={isLight}
              />
              <ColorField
                label={t('inspector.cameras')}
                value={displaySettings.cameraLabelColor}
                opacity={displaySettings.labelCategoryOpacity?.cameras ?? 1}
                onChange={(c) => updateDisplaySettings({ cameraLabelColor: c })}
                onOpacityChange={(op) =>
                  updateDisplaySettings({
                    labelCategoryOpacity: {
                      ...displaySettings.labelCategoryOpacity,
                      cameras: op,
                    },
                  })
                }
                isLight={isLight}
              />
              <ColorField
                label={t('tool.props')}
                value={displaySettings.propLabelColor}
                opacity={displaySettings.labelCategoryOpacity?.props ?? 1}
                onChange={(c) => updateDisplaySettings({ propLabelColor: c })}
                onOpacityChange={(op) =>
                  updateDisplaySettings({
                    labelCategoryOpacity: {
                      ...displaySettings.labelCategoryOpacity,
                      props: op,
                    },
                  })
                }
                isLight={isLight}
              />
              <ColorField
                label={t('inspector.tracks')}
                value={displaySettings.trackLabelColor}
                opacity={displaySettings.labelCategoryOpacity?.tracks ?? 1}
                onChange={(c) => updateDisplaySettings({ trackLabelColor: c })}
                onOpacityChange={(op) =>
                  updateDisplaySettings({
                    labelCategoryOpacity: {
                      ...displaySettings.labelCategoryOpacity,
                      tracks: op,
                    },
                  })
                }
                isLight={isLight}
              />
              <ColorField
                label={t('inspector.lights')}
                value={displaySettings.lightLabelColor}
                opacity={displaySettings.labelCategoryOpacity?.lights ?? 1}
                onChange={(c) => updateDisplaySettings({ lightLabelColor: c })}
                onOpacityChange={(op) =>
                  updateDisplaySettings({
                    labelCategoryOpacity: {
                      ...displaySettings.labelCategoryOpacity,
                      lights: op,
                    },
                  })
                }
                isLight={isLight}
              />
              <ColorField
                label={t('inspector.doorsWins')}
                value={displaySettings.doorWindowLabelColor}
                opacity={displaySettings.labelCategoryOpacity?.doorWindows ?? 1}
                onChange={(c) => updateDisplaySettings({ doorWindowLabelColor: c })}
                onOpacityChange={(op) =>
                  updateDisplaySettings({
                    labelCategoryOpacity: {
                      ...displaySettings.labelCategoryOpacity,
                      doorWindows: op,
                    },
                  })
                }
                isLight={isLight}
              />
              <ColorField
                label={t('inspector.measures')}
                value={displaySettings.measurementLabelColor}
                opacity={displaySettings.labelCategoryOpacity?.measurements ?? 1}
                onChange={(c) => updateDisplaySettings({ measurementLabelColor: c })}
                onOpacityChange={(op) =>
                  updateDisplaySettings({
                    labelCategoryOpacity: {
                      ...displaySettings.labelCategoryOpacity,
                      measurements: op,
                    },
                  })
                }
                isLight={isLight}
              />
            </div>
          </RubricSection>

          {/* Plan Layers (§6.1): visibility, lock & opacity per layer */}
          <RubricSection
            persistKey="inspectorpanel.layers"
            title={t('inspector.layers')}
            icon={<Layers className="w-3.5 h-3.5 text-violet-500" />}
            defaultOpen={false}
            isLight={isLight}
          >
            <LayersPanel />
          </RubricSection>

          {/* Rubric 6: Declutter Floor Plan */}
          <RubricSection
            persistKey="inspectorpanel.declutter-floor-plan"
            title={t('inspector.declutterFloorPlan')}
            icon={<Grid3x3 className="w-3.5 h-3.5 text-ok" />}
            defaultOpen={false}
            isLight={isLight}
          >
            <div className="grid grid-cols-2 gap-1.5">
              <PillToggle on={displaySettings.showWaypoints} onClick={() => updateDisplaySettings({ showWaypoints: !displaySettings.showWaypoints })} label={t('inspector.waypointsPaths')} isLight={isLight} />
              <PillToggle on={displaySettings.showFovCones} onClick={() => updateDisplaySettings({ showFovCones: !displaySettings.showFovCones })} label={t('inspector.cameraFOVCones')} isLight={isLight} />
              <PillToggle on={displaySettings.showLightBeams} onClick={() => updateDisplaySettings({ showLightBeams: !displaySettings.showLightBeams })} label={t('inspector.lightBeams')} isLight={isLight} />
              <PillToggle on={displaySettings.showStoryboardThumbs} onClick={() => updateDisplaySettings({ showStoryboardThumbs: !displaySettings.showStoryboardThumbs })} label={t('inspector.storyboardFrames')} isLight={isLight} />
              <PillToggle on={displaySettings.showDoorWindowLabels} onClick={() => updateDisplaySettings({ showDoorWindowLabels: !displaySettings.showDoorWindowLabels })} label={t('inspector.doorWindowLabels')} isLight={isLight} />
              <PillToggle
                on={displaySettings.showGrid || activeSetup.gridSettings?.showGrid === true}
                onClick={() => {
                  const next = !(displaySettings.showGrid || activeSetup.gridSettings?.showGrid === true);
                  updateDisplaySettings({ showGrid: next });
                  setGridSettings({ showGrid: next });
                }}
                label={t('inspector.gridAxes')}
                isLight={isLight}
              />
            </div>

            {/* Camera FOV Cone Opacity Slider */}
            {displaySettings.showFovCones !== false && (
              <div className="pt-2.5 mt-2 border-t border-slate-700/30">
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="opacity-70">{t('inspector.cameraFOVConeOpacity')}</span>
                  <span className="font-mono text-accent-ink font-bold">
                    {Math.round((displaySettings.fovConeOpacity ?? 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  step={5}
                  value={Math.round((displaySettings.fovConeOpacity ?? 1) * 100)}
                  onChange={(e) =>
                    updateDisplaySettings({
                      fovConeOpacity: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-sky-500 cursor-pointer h-1.5"
                />
              </div>
            )}
          </RubricSection>

          {/* Rubric 7: Reference Images */}
          {backgroundImages.length > 0 && (
            <RubricSection
              // Key is fixed while the title carries a live count: a key that
              // changed with the count would file the preference under a new
              // slot every time an image was added.
              persistKey="inspectorpanel.reference-images"
              title={t('inspector.referenceImagesCount', { count: backgroundImages.length })}
              icon={<ImageIcon className="w-3.5 h-3.5 text-teal-500" />}
              defaultOpen={false}
              isLight={isLight}
            >
              <div className="space-y-3">
                {backgroundImages.map((bg, idx) => (
                  <div
                    key={bg.id}
                    className={`p-2.5 rounded-xl border ${
                      'bg-surface-sunken border-line'
                    }`}
                  >
                    {/* Header row */}
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-mono font-bold text-teal-500 uppercase truncate pr-2">
                        {bg.name || t('inspector.referenceNumber', { number: idx + 1 })}
                      </span>
                      <button
                        onClick={() => updateBackgroundImage(bg.id, { visible: !bg.visible })}
                        title={bg.visible ? t('inspector.hideOnCanvas') : t('inspector.showOnCanvas')}
                        aria-label={bg.visible ? t('inspector.hideOnCanvas') : t('inspector.showOnCanvas')}
                        aria-pressed={bg.visible}
                        className="p-1 rounded hover:bg-slate-500/15 transition-colors"
                      >
                        <Eye
                          className={`w-3.5 h-3.5 ${bg.visible ? 'text-teal-500' : 'text-slate-500'}`}
                        />
                      </button>
                    </div>

                    {/* Opacity */}
                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="opacity-60">{t('inspector.opacity')}</span>
                        <span className="font-mono font-bold text-teal-500">
                          {Math.round((bg.opacity ?? 0.5) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.05}
                        max={1}
                        step={0.05}
                        value={bg.opacity ?? 0.5}
                        onChange={(e) =>
                          updateBackgroundImage(bg.id, { opacity: parseFloat(e.target.value) })
                        }
                        className="w-full accent-teal-500 cursor-pointer"
                      />
                    </div>

                    {/* Visibility & Lock Toggles */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => updateBackgroundImage(bg.id, { visible: !bg.visible })}
                        aria-pressed={bg.visible}
                        className={`py-1.5 text-[10px] font-semibold rounded-lg border flex items-center justify-center gap-1 transition-colors ${
                          bg.visible
                            ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-300 dark:border-teal-800'
                            : 'bg-surface-muted text-ink-muted border-line-strong'
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        {bg.visible ? t('inspector.visible') : t('inspector.hidden')}
                      </button>
                      <button
                        onClick={() => updateBackgroundImage(bg.id, { locked: !bg.locked })}
                        title={bg.locked ? t('inspector.unlockAllowMovingResizing') : t('inspector.lockPreventAccidentalMoves')}
                        aria-pressed={bg.locked}
                        className={`py-1.5 text-[10px] font-semibold rounded-lg border flex items-center justify-center gap-1 transition-colors ${
                          bg.locked
                            ? 'bg-warn-soft text-warn border-amber-300 dark:border-amber-800'
                            : 'bg-surface-muted text-ink-muted border-line-strong'
                        }`}
                      >
                        {bg.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                        {bg.locked ? t('inspector.locked') : t('inspector.unlocked')}
                      </button>
                    </div>

                    {/* Delete */}
                    <button
                      onClick={() => removeBackgroundImage(bg.id)}
                      className={`mt-2 w-full py-1.5 text-[10px] font-semibold rounded-lg border flex items-center justify-center gap-1 transition-colors ${
                        isLight
                          ? 'bg-red-50 text-red-600 border-red-300 hover:bg-red-100'
                          : 'bg-red-950/30 text-red-400 border-red-900 hover:bg-red-950/60'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" />
                      {t('inspector.deleteImage')}
                    </button>
                  </div>
                ))}

                <p className={`text-[10px] italic text-ink-subtle`}>
                  {t('inspector.clickAnImageOnTheCanvasTo', { key: 'Delete' })}
                </p>
              </div>
            </RubricSection>
          )}

          <div className={`pt-4 border-t border-line`}>
            <h4 className="text-[11px] font-bold uppercase tracking-wider opacity-60 mb-2">
              {t('inspector.sceneStatistics')}
            </h4>            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className={`p-2.5 rounded-lg border bg-surface-sunken border-line`}>
                <span className="opacity-60 block text-[10px]">{t('inspector.totalELEMENTS')}</span>
                <span className="text-base font-bold font-mono text-accent-ink">{activeSetup.elements.length}</span>
              </div>
              <div className={`p-2.5 rounded-lg border bg-surface-sunken border-line`}>
                <span className="opacity-60 block text-[10px]">{t('inspector.plannedSHOTS')}</span>
                <span className="text-base font-bold font-mono text-ok">{activeSetup.shots.length}</span>
              </div>
            </div>
          </div>
        </PlanSettingsHeader>
      </div>
    );
  }

  // Multi-element selection
  if (selectedElementIds.length > 1) {
    const allLocked = selectedElementIds.every((id) => activeSetup.elements.find((e) => e.id === id)?.locked);

    // The one plan group whose full member set equals this selection.
    const activeGroup = (activeSetup.groups || []).find(
      (group) =>
        selectedElementIds.length >= 2 &&
        group.childIds.length === selectedElementIds.length &&
        selectedElementIds.every((id) => group.childIds.includes(id)),
    );
    const persistGroups = (groups: SceneSetup['groups']) => updateSetupMeta({ groups } as Partial<SceneSetup>);
    const groupMemberPoses = (transformed: FloorPlanElement): Record<string, unknown> => {
      const patch: Record<string, unknown> = { x: transformed.x, y: transformed.y, rotation: transformed.rotation };
      if ('x2' in transformed) {
        patch.x2 = (transformed as WallElement).x2;
        patch.y2 = (transformed as WallElement).y2;
      }
      if (transformed.type === 'stroke') {
        patch.points = (transformed as StrokeElement).points;
      } else if ('path' in transformed) {
        patch.path = (transformed as { path?: Waypoint[] }).path;
      }
      return patch;
    };
    /** Whole-group rigid rotate around the shared pivot (falls back to per-element spins). */
    const rotateMultiSelection = (delta: number) => {
      if (!activeGroup) {
        selectedElementIds.forEach((id) => rotateElementBy(id, delta));
        return;
      }
      const baked = bakeGroupRotation(activeSetup.elements, activeGroup.childIds, delta);
      const updates: { id: string; updates: Partial<FloorPlanElement> }[] = [];
      activeSetup.elements.forEach((el, index) => {
        const nextEl = baked[index];
        if (nextEl !== el) updates.push({ id: el.id, updates: groupMemberPoses(nextEl) as Partial<FloorPlanElement> });
      });
      if (updates.length > 0) updateMultipleElements(updates, true);
    };
    return (
      <div
        id="inspector-panel-multi"
        className={`flex flex-col h-full text-xs p-4 space-y-4 select-none ${
          'bg-surface text-ink'
        }`}
      >
        <div className={`flex items-center justify-between pb-3 border-b border-line`}>
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-accent-ink" />
            <h3 className="text-xs font-bold uppercase tracking-wider">
              {t('inspector.countItemsSelected', { count: selectedElementIds.length })}
            </h3>
          </div>

          <button
            onClick={() => {
              const selectedEls = activeSetup.elements.filter((e) => selectedElementIds.includes(e.id));
              const anyUnlocked = selectedEls.some((e) => !e.locked);
              updateMultipleElements(
                selectedElementIds.map((id) => ({ id, updates: { locked: anyUnlocked } })),
                true
              );
            }}
            title={t('inspector.lockOrUnlockAllSelectedElementsPrevent')}
            aria-pressed={selectedElementIds.every((id) => activeSetup.elements.find((e) => e.id === id)?.locked)}
            className={`py-1.5 px-2.5 rounded-lg border flex items-center gap-1.5 font-bold text-xs transition-colors ${
              selectedElementIds.every((id) => activeSetup.elements.find((e) => e.id === id)?.locked)
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/40 hover:bg-amber-500/30'
                : isLight
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            {selectedElementIds.every((id) => activeSetup.elements.find((e) => e.id === id)?.locked) ? (
              <>
                <Lock className="w-3.5 h-3.5 text-warn" />
                <span>{t('inspector.allLocked')}</span>
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5" />
                <span>{t('inspector.lockAll')}</span>
              </>
            )}
          </button>
        </div>

        <p className="text-xs opacity-75">
          {t('inspector.multipleFloorPlanElementsSelectedYouCan')}
        </p>

        {/* Reusable assemblies (plan §6.5): save the selection as a template */}
        <button
          onClick={() => void promptSaveAssemblyFromIds(selectedElementIds, activeSetup.elements, prompt)}
          className={`w-full flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold border transition-colors ${
            isLight
              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300'
              : 'bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-300 border-emerald-800'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>{t('inspector.saveSelectionAsAssembly')}</span>
        </button>

        {/* Multi rotate buttons */}
        <div className="space-y-1.5 pt-2">
          <span id={`${fieldId}-rotate-selection-group`} className="text-[10px] font-bold uppercase opacity-60 block">{t('inspector.rotateSelection')}</span>
          <div role="group" aria-labelledby={`${fieldId}-rotate-selection-group`} className="grid grid-cols-2 gap-2">
            <button
              onClick={() => rotateMultiSelection(-45)}
              className={`py-2 px-3 border rounded-lg flex items-center justify-center gap-1.5 font-medium transition-colors ${
                'bg-surface-muted hover:bg-surface-hover text-ink-soft border-line-strong'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('inspector.rotate45')}</span>
            </button>
            <button
              onClick={() => rotateMultiSelection(45)}
              className={`py-2 px-3 border rounded-lg flex items-center justify-center gap-1.5 font-medium transition-colors ${
                'bg-surface-muted hover:bg-surface-hover text-ink-soft border-line-strong'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{t('inspector.rotate452')}</span>
            </button>
          </div>
        </div>

        {/* Plan group: rigid rotate + shared keyframe animation */}
        {(() => {
          if (!activeGroup) {
            return (
              <p className="text-[10px] opacity-50 leading-snug">
                {t('inspector.tipGroupItemsRightClickGroupTo')}
              </p>
            );
          }
          const keyframes = (activeGroup.path || []).slice().sort((a, b) => a.beat - b.beat);
          const nextBeat = Math.max(2, ...keyframes.map((wp) => wp.beat + 1));
          const addGroupKeyframe = () => {
            const members = activeGroup.childIds
              .map((id) => activeSetup.elements.find((el) => el.id === id))
              .filter((el): el is FloorPlanElement => !!el);
            const pivot = groupPivotOf(members);
            if (!pivot) return;
            const last = keyframes[keyframes.length - 1];
            const carried = last ? (last.rotation ?? 0) : 0;
            // Spawn each new keyframe clear of the previous one (the way camera
            // waypoints do). Stacking them on the same pivot made the group look
            // like it was not animating at all, because every beat resolved to
            // the same position.
            const origin = last ?? pivot;
            const spawnX = Math.round(origin.x + (last ? 80 : 0));
            const spawnY = Math.round(origin.y);
            persistGroups([
              ...(activeSetup.groups || []).map((g) =>
                g.id !== activeGroup.id
                  ? g
                  : { ...g, path: [...(g.path || []), { id: createId('gpwp'), x: spawnX, y: spawnY, beat: nextBeat, rotation: carried }] },
              ),
            ]);
            if (nextBeat > (activeSetup.totalBeats || 1)) updateSetupMeta({ totalBeats: nextBeat });
          };
          const updateGroupKeyframe = (wpId: string, patch: Partial<Waypoint>) => {
            persistGroups(
              (activeSetup.groups || []).map((g) =>
                g.id !== activeGroup.id
                  ? g
                  : { ...g, path: (g.path || []).map((wp) => (wp.id === wpId ? { ...wp, ...patch } : wp)) },
              ),
            );
          };
          const deleteGroupKeyframe = (wpId: string) => {
            persistGroups(
              (activeSetup.groups || []).map((g) =>
                g.id !== activeGroup.id
                  ? g
                  : { ...g, path: (g.path || []).filter((wp) => wp.id !== wpId) },
              ),
            );
          };
          return (
            <>
              <div className="space-y-1.5 pt-2">
                <label className="text-[10px] font-bold uppercase opacity-60 block">
                  {t('inspector.groupCountItems', { count: activeGroup.childIds.length })}
                </label>
                <p className="text-[10px] opacity-50 leading-snug">
                  {t('inspector.rotationTurnsTheWholeGroupAroundIts')}
                </p>
                <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                  {keyframes.length === 0 && (
                    <p className="text-[10px] opacity-50">{t('inspector.noKeyframesYet')}</p>
                  )}
                  {keyframes.map((wp) => (
                    <div
                      key={wp.id}
                      className={`flex items-center gap-1.5 p-1 rounded border ${
                        'border-line bg-surface-sunken'
                      }`}
                    >
                      <span className="w-6 text-[10px] font-mono font-bold text-accent-ink">B{wp.beat}</span>
                      <input
                        type="number"
                        min={1}
                        value={wp.beat}
                        onChange={(e) => updateGroupKeyframe(wp.id, { beat: Math.max(1, Math.round(Number(e.target.value)) || 1) })}
                        title={t('inspector.beat')}
                        aria-label={t('inspector.groupKeyframeBeatCurrentlyBeat', { beat: wp.beat })}
                        className={`w-12 border rounded px-1 py-0.5 text-[10px] font-mono bg-surface border-line-strong`}
                      />
                      <input
                        type="number"
                        value={Math.round(wp.rotation ?? 0)}
                        onChange={(e) => updateGroupKeyframe(wp.id, { rotation: Number(e.target.value) || 0 })}
                        title={t('inspector.rotationDeltaAtThisKeyframeDegrees')}
                        aria-label={t('inspector.groupKeyframeRotationDeltaInDegrees')}
                        className={`flex-1 min-w-0 border rounded px-1 py-0.5 text-[10px] font-mono bg-surface border-line-strong`}
                      />
                      <span className="text-[10px] opacity-50">{t('inspector.deg')}</span>
                      <button
                        onClick={() => deleteGroupKeyframe(wp.id)}
                        title={t('inspector.deleteKeyframe')}
                        aria-label={t('inspector.deleteGroupKeyframe')}
                        className="p-1 rounded text-red-500 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  onClick={addGroupKeyframe}
                  className={`w-full py-2 border rounded-lg text-xs font-semibold cursor-pointer select-none active:scale-[0.98] transition-transform ${
                    'bg-emerald-50 dark:bg-slate-800 text-ok border-emerald-300 dark:border-slate-700 hover:bg-emerald-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {t('inspector.addGroupKeyframeBeatBeat', { beat: nextBeat })}
                </button>
              </div>
            </>
          );
        })()}

        {/* Align & Distribute tools */}
        <div className="space-y-3 pt-2">
          <div>
            <span id={`${fieldId}-align-selection-group`} className="text-[10px] font-bold uppercase opacity-60 block mb-1.5">{t('inspector.alignSelection')}</span>
            <div role="group" aria-labelledby={`${fieldId}-align-selection-group`} className="grid grid-cols-6 gap-1.5">
              {(
                [
                  { mode: 'left' as AlignMode, Icon: AlignLeft, title: t('inspector.alignLeftEdges') },
                  { mode: 'hcenter' as AlignMode, Icon: AlignCenterHorizontal, title: t('inspector.alignHorizontalCenters') },
                  { mode: 'right' as AlignMode, Icon: AlignRight, title: t('inspector.alignRightEdges') },
                  { mode: 'top' as AlignMode, Icon: AlignStartVertical, title: t('inspector.alignTopEdges') },
                  { mode: 'vcenter' as AlignMode, Icon: AlignCenterVertical, title: t('inspector.alignVerticalCenters') },
                  { mode: 'bottom' as AlignMode, Icon: AlignEndVertical, title: t('inspector.alignBottomEdges') },
                ]
              ).map(({ mode, Icon, title }) => {
                const doAlign = () => {
                  const els = activeSetup.elements.filter((e) => selectedElementIds.includes(e.id));
                  if (els.length < 2) return;
                  const bounds = els.map((e) => ({ el: e, b: getElementBounds(e) }));
                  const minX = Math.min(...bounds.map((x) => x.b.minX));
                  const maxX = Math.max(...bounds.map((x) => x.b.maxX));
                  const minY = Math.min(...bounds.map((x) => x.b.minY));
                  const maxY = Math.max(...bounds.map((x) => x.b.maxY));
                  const cx = (minX + maxX) / 2;
                  const cy = (minY + maxY) / 2;
                  const updates = bounds.map(({ el, b }) => {
                    let nx = el.x;
                    let ny = el.y;
                    if (mode === 'left') nx = el.x + (minX - b.minX);
                    else if (mode === 'right') nx = el.x + (maxX - b.maxX);
                    else if (mode === 'hcenter') nx = el.x + (cx - (b.minX + b.maxX) / 2);
                    else if (mode === 'top') ny = el.y + (minY - b.minY);
                    else if (mode === 'bottom') ny = el.y + (maxY - b.maxY);
                    else if (mode === 'vcenter') ny = el.y + (cy - (b.minY + b.maxY) / 2);
                    return { id: el.id, updates: { x: Math.round(nx), y: Math.round(ny) } };
                  });
                  updateMultipleElements(updates, true);
                };
                return (
                  <button
                    key={mode}
                    onClick={doAlign}
                    title={title}
                    aria-label={title}
                    className={`py-2 border rounded-lg flex items-center justify-center transition-colors ${
                      isLight
                        ? 'bg-slate-100 hover:bg-sky-100 text-slate-600 hover:text-sky-700 border-slate-300'
                        : 'bg-slate-800 hover:bg-sky-950 text-slate-300 hover:text-sky-300 border-slate-700'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span id={`${fieldId}-distribute-spacing-3-items-group`} className="text-[10px] font-bold uppercase opacity-60 block mb-1.5">{t('inspector.distributeSpacing3Items')}</span>
            <div role="group" aria-labelledby={`${fieldId}-distribute-spacing-3-items-group`} className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  const els = activeSetup.elements.filter((e) => selectedElementIds.includes(e.id));
                  if (els.length < 3) return;
                  const bounds = els.map((e) => ({ el: e, b: getElementBounds(e) }));
                  bounds.sort((a, c) => (a.b.minX + a.b.maxX) / 2 - (c.b.minX + c.b.maxX) / 2);
                  const minC = (bounds[0].b.minX + bounds[0].b.maxX) / 2;
                  const maxC = (bounds[bounds.length - 1].b.minX + bounds[bounds.length - 1].b.maxX) / 2;
                  const step = (maxC - minC) / (bounds.length - 1);
                  const updates = bounds.map(({ el, b }, i) => ({
                    id: el.id,
                    updates: { x: Math.round(el.x + (minC + step * i - (b.minX + b.maxX) / 2)) },
                  }));
                  updateMultipleElements(updates, true);
                }}
                title={t('inspector.evenlySpaceSelectedItemsHorizontally')}
                className={`py-2 border rounded-lg flex items-center justify-center gap-1.5 font-medium transition-colors ${
                  isLight
                    ? 'bg-slate-100 hover:bg-sky-100 text-slate-600 hover:text-sky-700 border-slate-300'
                    : 'bg-slate-800 hover:bg-sky-950 text-slate-300 hover:text-sky-300 border-slate-700'
                }`}
              >
                <AlignHorizontalSpaceBetween className="w-4 h-4" />
                <span>{t('inspector.horizontal')}</span>
              </button>
              <button
                onClick={() => {
                  const els = activeSetup.elements.filter((e) => selectedElementIds.includes(e.id));
                  if (els.length < 3) return;
                  const bounds = els.map((e) => ({ el: e, b: getElementBounds(e) }));
                  bounds.sort((a, c) => (a.b.minY + a.b.maxY) / 2 - (c.b.minY + c.b.maxY) / 2);
                  const minC = (bounds[0].b.minY + bounds[0].b.maxY) / 2;
                  const maxC = (bounds[bounds.length - 1].b.minY + bounds[bounds.length - 1].b.maxY) / 2;
                  const step = (maxC - minC) / (bounds.length - 1);
                  const updates = bounds.map(({ el, b }, i) => ({
                    id: el.id,
                    updates: { y: Math.round(el.y + (minC + step * i - (b.minY + b.maxY) / 2)) },
                  }));
                  updateMultipleElements(updates, true);
                }}
                title={t('inspector.evenlySpaceSelectedItemsVertically')}
                className={`py-2 border rounded-lg flex items-center justify-center gap-1.5 font-medium transition-colors ${
                  isLight
                    ? 'bg-slate-100 hover:bg-sky-100 text-slate-600 hover:text-sky-700 border-slate-300'
                    : 'bg-slate-800 hover:bg-sky-950 text-slate-300 hover:text-sky-300 border-slate-700'
                }`}
              >
                <AlignVerticalSpaceBetween className="w-4 h-4" />
                <span>{t('inspector.vertical')}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="pt-3">
          <button
            onClick={deleteSelectedElements}
            disabled={allLocked}
            title={allLocked ? t('inspector.lockedElementsCannotBeDeleted') : t('inspector.deleteSelectedElements')}
            className={`w-full flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-colors border ${
              allLocked
                ? 'bg-slate-500/10 text-slate-500 border-slate-600/30 cursor-not-allowed opacity-60'
                : 'bg-red-500/10 hover:bg-red-500/20 text-red-500 border-red-500/30'
            }`}
          >
            <Trash2 className="w-4 h-4 text-red-400" />
            <span>{t('inspector.deleteCountSelectedItems', { count: selectedElementIds.length })}</span>
          </button>
        </div>
      </div>
    );
  }

  // Single element selected
  const activeId = selectedElementIds[0];
  const el = activeSetup.elements.find((e) => e.id === activeId);
  if (!el) return null;

  // Shown with 0° = facing down for actors, cameras and lights (domain/plan/rotation).
  const currentRotation = shownRotation(el.type, el.rotation);
  const facing = usesFacingRotation(el.type);

  return (
    <div
      id="inspector-panel"
      className={`flex flex-col h-full p-4 space-y-4 select-none overflow-y-auto custom-scrollbar text-xs ${
        'bg-surface text-ink'
      }`}
    >
      {/* 1. Header with Delete & Duplicate */}
      <div className={`flex items-center justify-between pb-3 border-b border-line`}>
        <div className="flex items-center gap-2">
          {el.type === 'camera' ? (
            <MovieCameraIcon className="w-4 h-4 text-accent-ink" />
          ) : el.type === 'actor' ? (
            <User className="w-4 h-4 text-ok" />
          ) : el.type === 'light' ? (
            <FresnelLightIcon className="w-4 h-4 text-warn" />
          ) : (
            <Sliders className="w-4 h-4 text-purple-500" />
          )}
          <h3 className="text-xs font-bold uppercase tracking-wider">
            {t('inspector.typeInspector', { type: ELEMENT_TYPE_KEYS[el.type] ? t(ELEMENT_TYPE_KEYS[el.type]) : el.type })}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => updateElement(el.id, { locked: !el.locked })}
            title={el.locked ? t('inspector.unlockElementAllowMovingRotatingL') : t('inspector.lockElementPreventAccidentalDragMovesL')}
            aria-pressed={el.locked}
            className={`px-2 py-1 rounded-lg border flex items-center gap-1 font-bold text-xs transition-colors ${
              el.locked
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/40 hover:bg-amber-500/30'
                : isLight
                  ? 'text-slate-600 hover:text-slate-900 border-slate-300 hover:bg-slate-100'
                  : 'text-slate-400 hover:text-white border-slate-700 hover:bg-slate-800'
            }`}
          >
            {el.locked ? <Lock className="w-3.5 h-3.5 text-warn" /> : <Unlock className="w-3.5 h-3.5" />}
            <span>{el.locked ? t('inspector.locked') : t('inspector.lock')}</span>
          </button>
          <button
            onClick={duplicateSelected}
            title={t('inspector.duplicateCtrlD')}
            aria-label={t('inspector.duplicateCtrlD')}
            className={`p-1.5 rounded-lg transition-colors ${
              'text-ink-muted hover:text-ink hover:bg-surface-hover'
            }`}
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={deleteSelectedElements}
            disabled={el.locked}
            title={el.locked ? t('inspector.lockedElementsCannotBeDeleted') : t('inspector.deleteElementDel')}
            aria-label={el.locked ? t('inspector.lockedElementsCannotBeDeleted') : t('inspector.deleteElementDel')}
            className={`p-1.5 rounded-lg transition-colors ${
              el.locked
                ? 'text-slate-500 cursor-not-allowed opacity-50'
                : 'text-red-500 hover:text-red-400 hover:bg-red-500/10'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 2. Common Properties (Name & Position Rubric) */}
      <div className="space-y-3">
        <div>
          <label htmlFor={`${fieldId}-element-name-label`} className={`block mb-1 font-medium text-ink-muted`}>{t('inspector.elementNameLabel')}</label>
          <input id={`${fieldId}-element-name-label`}
            type="text"
            value={el.name}
            onChange={(e) => updateElement(el.id, { name: e.target.value })}
            className={`w-full border rounded-lg p-2 focus:border-sky-500 focus:outline-none ${
              'bg-field text-ink border-line-strong'
            }`}
          />
        </div>

        <ElementPositionControls element={el} />

        {/* Position, Rotation & Transform Rubric */}
        <RubricSection
            persistKey="inspectorpanel.position-orientation"
          title={t('inspector.positionOrientation')}
          icon={<Move3d className="w-3.5 h-3.5 text-slate-400" />}
          badge={
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-500/10 opacity-75">
              X:{Math.round(el.x)} Y:{Math.round(el.y)} {currentRotation !== undefined ? `· ${currentRotation}°` : ''}
            </span>
          }
          defaultOpen={false}
          isLight={isLight}
        >
          {/* Rotation & Orientation Section */}
          {el.type !== 'wall' && el.type !== 'track' && el.type !== 'road' && el.type !== 'measurement' && el.type !== 'arrow' && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-xs flex items-center gap-1.5 opacity-80">
                  <Compass className="w-3.5 h-3.5 text-accent-ink" />
                  {t('inspector.rotationAngle')}
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={360}
                    value={currentRotation}
                    onChange={(e) => updateElement(el.id, { rotation: storedRotation(el.type, Number(e.target.value)) })}
                    className={`w-14 text-right border rounded px-1.5 py-0.5 font-mono text-xs font-bold text-accent-ink ${
                      'bg-surface border-line-strong'
                    }`}
                  />
                  <span className="text-xs font-mono font-bold text-accent-ink">°</span>
                </div>
              </div>

              {/* Slider */}
              <input
                type="range"
                min={0}
                max={360}
                value={currentRotation}
                onChange={(e) => updateElement(el.id, { rotation: storedRotation(el.type, Number(e.target.value)) })}
                className="w-full accent-sky-500 cursor-pointer"
              />

              {/* Quick Rotate Buttons */}
              <div className="grid grid-cols-4 gap-1 pt-0.5">
                <button
                  onClick={() => rotateElementBy(el.id, -90)}
                  title={t('inspector.rotate902')}
                  className={`py-1 text-[10px] font-mono rounded border flex items-center justify-center gap-0.5 ${
                    'bg-surface hover:bg-surface-hover border-line-strong'
                  }`}
                >
                  <RotateCcw className="w-2.5 h-2.5" /> -90°
                </button>
                <button
                  onClick={() => rotateElementBy(el.id, -45)}
                  title={t('inspector.rotate45')}
                  className={`py-1 text-[10px] font-mono rounded border flex items-center justify-center gap-0.5 ${
                    'bg-surface hover:bg-surface-hover border-line-strong'
                  }`}
                >
                  <RotateCcw className="w-2.5 h-2.5" /> -45°
                </button>
                <button
                  onClick={() => rotateElementBy(el.id, 45)}
                  title={t('inspector.rotate452')}
                  className={`py-1 text-[10px] font-mono rounded border flex items-center justify-center gap-0.5 ${
                    'bg-surface hover:bg-surface-hover border-line-strong'
                  }`}
                >
                  <RotateCw className="w-2.5 h-2.5" /> +45°
                </button>
                <button
                  onClick={() => rotateElementBy(el.id, 90)}
                  title={t('inspector.rotate90')}
                  className={`py-1 text-[10px] font-mono rounded border flex items-center justify-center gap-0.5 ${
                    'bg-surface hover:bg-surface-hover border-line-strong'
                  }`}
                >
                  <RotateCw className="w-2.5 h-2.5" /> +90°
                </button>
              </div>

              {/* Cardinal Facing Presets */}
              <div className="grid grid-cols-4 gap-1 text-[10px] font-mono">
                {(facing
                  ? DISPLAY_FACINGS
                  : [
                      { display: 0, label: '' },
                      { display: 90, label: '' },
                      { display: 180, label: '' },
                      { display: 270, label: '' },
                    ]
                ).map(({ display, label }) => (
                  <button
                    key={display}
                    onClick={() => updateElement(el.id, { rotation: storedRotation(el.type, display) })}
                    aria-pressed={currentRotation === display}
                    className={`py-0.5 rounded border text-center ${
                      currentRotation === display ? 'bg-accent text-white font-bold border-sky-500' : 'bg-surface border-line-strong'
                    }`}
                  >
                    {display}°{label ? ` (${FACING_LABEL_KEYS[label] ? t(FACING_LABEL_KEYS[label]) : label})` : ''}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Per-Item Opacity Slider */}
          <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
            <div className="flex justify-between text-[11px] mb-1 font-medium">
              <span className="text-ink-muted">{t('inspector.itemOpacity')}</span>
              <span className="font-mono font-bold text-accent-ink">
                {Math.round((el.opacity ?? 1.0) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round((el.opacity ?? 1.0) * 100)}
              onChange={(e) => updateElement(el.id, { opacity: Number(e.target.value) / 100 })}
              className="w-full accent-sky-500 cursor-pointer"
            />
          </div>
        </RubricSection>
      </div>

      {/* 3. CAMERA SPECIFIC INSPECTOR */}
        {el.type === 'camera' && (
          <CameraInspector cam={el as CameraElement} isLight={isLight} />
        )}

        {/* 4. ACTOR SPECIFIC INSPECTOR */}
        {el.type === 'actor' && (
          <ActorInspector actor={el as ActorElement} isLight={isLight} />
        )}

        {/* 5. LIGHT SPECIFIC INSPECTOR */}
        {el.type === 'light' && (
          <LightInspector light={el as LightElement} isLight={isLight} />
        )}

        {/* 6. PROP SPECIFIC INSPECTOR */}
        {el.type === 'prop' && (
          <PropInspector prop={el as PropElement} isLight={isLight} />
        )}

        {/* 7. WALL SPECIFIC INSPECTOR */}
        {el.type === 'wall' && (
          <WallInspector wall={el as WallElement} isLight={isLight} />
        )}

        {/* 7.5 TRACK SPECIFIC INSPECTOR */}
        {el.type === 'track' && (
          <TrackInspector track={el as TrackElement} isLight={isLight} />
        )}

        {/* 7b. STREET / ROAD INSPECTOR */}
        {el.type === 'road' && (
          <RoadInspector road={el as RoadElement} isLight={isLight} />
        )}

        {/* 8. DOOR SPECIFIC INSPECTOR */}
        {el.type === 'door' && (
          <DoorInspector door={el as DoorElement} isLight={isLight} />
        )}

        {/* 9. WINDOW SPECIFIC INSPECTOR */}
        {el.type === 'window' && (
          <WindowInspector win={el as WindowElement} isLight={isLight} />
        )}

        {/* 10. TEXT SPECIFIC INSPECTOR */}
        {el.type === 'text' && (
          <TextInspector txt={el as TextElement} isLight={isLight} />
        )}

        {/* 11. SHAPE SPECIFIC INSPECTOR */}
        {el.type === 'shape' && (
          <ShapeInspector shape={el as ShapeElement} isLight={isLight} />
        )}

        {/* 12. ARROW SPECIFIC INSPECTOR */}
        {el.type === 'arrow' && (
          <ArrowInspector arr={el as ArrowElement} isLight={isLight} />
        )}

        {/* 13. CABLE / PATCH RUN SPECIFIC INSPECTOR */}
        {el.type === 'cable' && (
          <CableInspector cable={el as CableElement} isLight={isLight} />
        )}

        {/* 14. CALLOUT ANNOTATION INSPECTOR */}
        {el.type === 'annotation' && (
          <AnnotationInspector ann={el as AnnotationElement} isLight={isLight} />
        )}

        {/* 15. ANNOTATIONS ON THIS ELEMENT (every type can carry callouts) */}
        {el.type !== 'annotation' && (
          <ElementAnnotationsSection elementId={el.id} isLight={isLight} />
        )}
    </div>
  );
};

