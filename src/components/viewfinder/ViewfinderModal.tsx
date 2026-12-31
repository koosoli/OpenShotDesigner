import React, { useEffect, useRef, useState } from 'react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { ActorElement, CameraElement, PropElement } from '../../types';
import { calculateFovAngle, isPointInCameraFov } from '../../utils/geometry';
import { loadStoryboardImageFile } from '../../utils/image';
import { storeImageAsset } from '../../utils/assetImages';
import { dataUrlToBlob } from '../../utils/projectMedia';
import { framesOf, setFramePatch, isSlotOmitted, slotsOf, START_SLOT, keyFrameImage } from '../../utils/storyboardFrames';
import { renderSimulatedFrame, SimulatedSubject } from '../../utils/simulatedFrame';
import {
  ASPECT_RATIOS,
  FOCAL_LENGTH_PRESETS,
} from '../../constants/presets';
import { BlockingPreview } from './BlockingPreview';
import { CameraOrientationControls } from './CameraOrientationControls';
import { ViewfinderScene } from './ViewfinderScene';
import { ViewfinderExposureControls } from './ViewfinderExposureControls';
import { ViewfinderLightingControls } from './ViewfinderLightingControls';
import { ProjectImage } from '../common/ProjectImage';
import { useDialogFocusTrap } from '../../utils/useDialogFocusTrap';
import {
  calculateLivePreviewFraming,
  compareOpticalFraming,
  type OpticalSetting,
} from '../../domain/camera/opticalComparison';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Grid,
  PenTool,
  RotateCw,
  Image as ImageIcon,
  Save,
  Smartphone,
  SwitchCamera,
  Video,
  VideoOff,
  Shield,
  X,
} from 'lucide-react';

import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { formatPlanDistance } from '../../domain/plan/gridUnits';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

export const ViewfinderModal: React.FC = () => {
  const { t } = useLanguage();
  // Stored height/rig/slot values stay English; only their display is mapped.
  const heightLabel = (height: string): string => {
    const keys: Record<string, I18nKey> = {
      Ground: 'vf.heightGround', Knee: 'vf.heightKnee', Waist: 'vf.heightWaist',
      'Eye Level': 'vf.heightEyeLevel', High: 'vf.heightHigh', 'Low Angle': 'vf.heightLowAngle',
      'High Angle': 'vf.heightHighAngle', "Overhead / Bird's Eye": 'vf.heightOverhead',
      'Dutch Angle': 'vf.heightDutch', "Bird's Eye": 'vf.heightBirdsEye', "Worm's Eye": 'vf.heightWormsEye',
    };
    return keys[height] ? t(keys[height]) : height;
  };
  const rigLabel = (rig: string): string => {
    const keys: Record<string, I18nKey> = {
      Tripod: 'canvasShot.rig.Tripod',
      'Broadcast Pedestal': 'canvasShot.rig.BroadcastPedestal',
      'Dana Dolly': 'canvasShot.rig.DanaDolly',
      Slider: 'canvasShot.rig.Slider',
      Steadicam: 'storyboard.movementValue.steadicam',
      Gimbal: 'canvasShot.rig.Gimbal',
      'Jib / Crane': 'canvasShot.rig.Jib_Crane',
      TechnoCrane: 'canvasShot.rig.TechnoCrane',
      Handheld: 'storyboard.movementValue.handheld',
      Drone: 'canvasShot.rig.Drone',
      'Car Mount': 'canvasShot.rig.CarMount',
      'Cable Cam': 'canvasShot.rig.CableCam',
    };
    return keys[rig] ? t(keys[rig]) : rig;
  };
  const slotLabel = (label: string): string => {
    if (label === 'Start') return t('storyboard.slot.start');
    if (label === 'End') return t('storyboard.slot.end');
    if (label === 'Frame') return t('storyboard.slot.frame');
    const beat = /^Beat (\d+)$/.exec(label);
    return beat ? t('storyboard.slot.beat', { number: beat[1] }) : label;
  };
  const {
    activeSetup,
    isViewfinderOpen,
    viewfinderCameraId,
    openViewfinder,
    closeViewfinder,
    updateElement,
    commitCurrentState,
    updateShot,
    addShot,
    selectedShotId,
  } = useFloorPlan();

  const { viewfinderFrame, setViewfinderFrame } = useWorkspaceUI();
  const [openedFrame, setOpenedFrame] = useState(viewfinderFrame);
  useEffect(() => {
    if (viewfinderFrame && isViewfinderOpen) {
      setOpenedFrame(viewfinderFrame);
      setCaptureSlot(viewfinderFrame.slotKey);
      setShowStoryboard(true);
      setViewfinderFrame(null);
    }
  }, [isViewfinderOpen, viewfinderFrame, setViewfinderFrame]);

  const [showRuleOfThirds, setShowRuleOfThirds] = useState(true);
  const [showCrosshair, setShowCrosshair] = useState(true);
  const [showSafeAreas, setShowSafeAreas] = useState(true);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [photoFeedback, setPhotoFeedback] = useState(false);
  const [showStoryboard, setShowStoryboard] = useState(viewfinderFrame !== null);
  const [sceneReady, setSceneReady] = useState(false);
  const sceneCanvas = useRef<HTMLCanvasElement>(null);
  const [opticalReference, setOpticalReference] = useState<(OpticalSetting & { cameraId: string }) | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Live camera (laptop webcam, phone or iPad camera) shown inside the finder
  // with every guide drawn on top, so a storyboard frame can be shot on the spot.
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const [liveOpticalReference, setLiveOpticalReference] = useState<(OpticalSetting & { cameraId: string }) | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  /** The still grabbed on capture: the finder freezes on it until retake. */
  const [frozenFrame, setFrozenFrame] = useState<string | null>(null);
  /** Which keyframe a capture lands on (camera start, a waypoint, the end). */
  const [captureSlot, setCaptureSlot] = useState(viewfinderFrame?.slotKey ?? START_SLOT);
  /** Set once the live <video> has real pixels (metadata loaded). */
  const [videoReady, setVideoReady] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  // The finder is painted over the workspace rather than replacing it, so
  // keyboard focus has to be held inside its panel while it is open. Only one
  // of the two panels below is ever mounted, so they can share the one ref.
  const dialogRef = useDialogFocusTrap(isViewfinderOpen);

  const stopLiveCamera = () => {
    setFrozenFrame(null);
    setVideoReady(false);
    setLiveOpticalReference(null);
    setLiveStream((current) => {
      current?.getTracks().forEach((track) => track.stop());
      return null;
    });
  };

  const startLiveCamera = async (
    mode: 'environment' | 'user' = facingMode,
    opticsReference?: OpticalSetting & { cameraId: string },
  ) => {
    setLiveError(null);
    setFrozenFrame(null);
    setVideoReady(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      setLiveError(t('vf.noCameraBrowser'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1920 } },
        audio: false,
      });
      // The permission prompt can outlive the modal: if it closed meanwhile,
      // release the camera immediately instead of leaving the LED on.
      if (!isOpenRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      // Swap streams in one step so the old tracks always get released.
      setLiveStream((current) => {
        current?.getTracks().forEach((track) => track.stop());
        return stream;
      });
      setLiveOpticalReference(opticsReference ?? null);
      setFacingMode(mode);
    } catch (error) {
      setLiveError(
        (error as DOMException)?.name === 'NotAllowedError'
          ? t('vf.cameraDeclined')
          : t('vf.noCameraDevice')
      );
    }
  };

  // Attach / release the stream, and never leave the camera running.
  useEffect(() => {
    if (videoRef.current && liveStream) {
      videoRef.current.srcObject = liveStream;
      videoRef.current.play().catch(() => undefined);
    }
  }, [liveStream]);

  const isOpenRef = useRef(isViewfinderOpen);
  useEffect(() => {
    isOpenRef.current = isViewfinderOpen;
    if (!isViewfinderOpen) stopLiveCamera();
  }, [isViewfinderOpen]);

  useEffect(() => () => stopLiveCamera(), []);

  // Space / Enter works as the shutter while the live picture is on screen.
  useEffect(() => {
    if (!liveStream) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (!frozenFrame) captureLiveFrame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!isViewfinderOpen) return null;

  // Camera A, B, C… in letter order, so Previous/Next and the list always step A → B → C
  // however the cameras happen to be ordered on the plan.
  const cameras = (activeSetup.elements.filter((e) => e.type === 'camera') as CameraElement[])
    .map((camera, order) => ({ camera, order }))
    .sort((a, b) =>
      (a.camera.cameraLabel || 'A').toUpperCase().localeCompare((b.camera.cameraLabel || 'A').toUpperCase(), undefined, { numeric: true })
      || a.order - b.order)
    .map(({ camera }) => camera);
  const selectedCamera =
    cameras.find((c) => c.id === viewfinderCameraId) || cameras[0];

  if (!selectedCamera) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md">
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="viewfinder-no-cameras-title"
          tabIndex={-1}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center max-w-md shadow-2xl"
        >
          <Camera className="w-12 h-12 mx-auto text-slate-500 mb-3" />
          <h3 id="viewfinder-no-cameras-title" className="text-base font-bold text-white mb-1">{t('vf.noCameras')}</h3>
          <p className="text-xs text-slate-400 mb-4">
            {t('vf.noCamerasHint')}
          </p>
          <button
            onClick={closeViewfinder}
            className="px-4 py-2 bg-accent hover:bg-accent-hover text-white rounded-lg text-xs font-semibold"
          >
            {t('vf.closeViewfinder')}
          </button>
        </div>
      </div>
    );
  }

  const cameraIndex = cameras.findIndex((c) => c.id === selectedCamera.id);
  const prevCamera = cameras[(cameraIndex - 1 + cameras.length) % cameras.length];
  const nextCamera = cameras[(cameraIndex + 1) % cameras.length];

  // Camera parameters
  const cameraPos = { x: selectedCamera.x, y: selectedCamera.y };
  const focal = Number.isFinite(selectedCamera.focalLength) && selectedCamera.focalLength > 0 ? selectedCamera.focalLength : 35;
  const fovAngle = calculateFovAngle(focal, selectedCamera.sensorFormat);
  const aspectRatio = ASPECT_RATIOS.find(({ value }) => value === selectedCamera.aspectRatio)?.ratio ?? 16 / 9;
  const throwDist = selectedCamera.throwDistance || 400;
  const currentOptics: OpticalSetting = { focalLength: focal, sensorFormat: selectedCamera.sensorFormat };
  const opticalComparison = opticalReference?.cameraId === selectedCamera.id
    ? compareOpticalFraming(opticalReference, currentOptics)
    : null;
  const livePreviewFraming = liveOpticalReference?.cameraId === selectedCamera.id
    ? calculateLivePreviewFraming(liveOpticalReference, currentOptics)
    : { scale: 1, sourceLimited: false };
  const simulatedMagnification = Math.max(0.45, Math.min(3.5, compareOpticalFraming(
    { focalLength: 35, sensorFormat: 'Super35' },
    currentOptics,
  ).magnificationRatio));
  const changeOptics = (next: Partial<OpticalSetting>) => {
    setOpticalReference({ cameraId: selectedCamera.id, ...currentOptics });
    const updated = { ...currentOptics, ...next };
    updateElement(selectedCamera.id, {
      focalLength: updated.focalLength,
      sensorFormat: updated.sensorFormat,
      fovAngle: calculateFovAngle(updated.focalLength, updated.sensorFormat),
    });
  };
  const selectViewfinderCamera = (cameraId: string) => {
    const camera = cameras.find((candidate) => candidate.id === cameraId);
    if (liveStream && camera) {
      setLiveOpticalReference({
        cameraId: camera.id,
        focalLength: camera.focalLength || 35,
        sensorFormat: camera.sensorFormat,
      });
    }
    if (camera?.id === selectedCamera.id) return;
    // A frozen capture belongs to the camera it was taken on; never carry it to the next one.
    setFrozenFrame(null);
    setOpenedFrame(null);
    setCaptureSlot(START_SLOT);
    setShowStoryboard(false);
    openViewfinder(cameraId);
  };

  // Find all actors in FOV
  const actors = activeSetup.elements.filter((e) => e.type === 'actor') as ActorElement[];
  const visibleActors = actors
    .map((actor) => {
      const fovCheck = isPointInCameraFov(
        { x: actor.x, y: actor.y },
        cameraPos,
        selectedCamera.rotation,
        fovAngle,
        throwDist
      );
      return { actor, ...fovCheck };
    })
    .filter((res) => res.inFrame)
    .sort((a, b) => b.distance - a.distance); // Render back-to-front

  // Find props in FOV
  const props = activeSetup.elements.filter((e) => e.type === 'prop') as PropElement[];
  const visibleProps = props
    .map((prop) => {
      const fovCheck = isPointInCameraFov(
        { x: prop.x, y: prop.y },
        cameraPos,
        selectedCamera.rotation,
        fovAngle,
        throwDist
      );
      return { prop, ...fovCheck };
    })
    .filter((res) => res.inFrame)
    .sort((a, b) => b.distance - a.distance);

  // Aspect ratio helper
  const getAspectRatioStyle = (ar?: string) => {
    switch (ar) {
      case '4:3':
        return 'aspect-[4/3] max-w-[560px]';
      case '1.85:1':
        return 'aspect-[1.85/1] max-w-[740px]';
      case '9:16':
        return 'aspect-[9/16] max-w-[340px]';
      case '2.39:1':
        return 'aspect-[2.39/1] max-w-[820px]';
      default:
        return 'aspect-[16/9] max-w-[760px]';
    }
  };

  // The shot this camera covers — where storyboard art is read from and saved to.
  const targetShot =
    (openedFrame?.cameraId === selectedCamera.id
      ? activeSetup.shots.find((shot) => shot.id === openedFrame.shotId)
      : undefined) ||
    activeSetup.shots.find((shot) => shot.id === selectedShotId && shot.cameraId === selectedCamera.id) ||
    activeSetup.shots.find((shot) => shot.id === selectedCamera.associatedShotId && shot.cameraId === selectedCamera.id) ||
    activeSetup.shots.find((shot) => shot.cameraId === selectedCamera.id);

  // Exposure / recording settings: stored on the camera (and the shot's frame
  // rate) so they survive, print, and travel with the project.
  const aperture = selectedCamera.aperture || 'f/2.8';
  const iso = selectedCamera.iso ?? 800;
  const shutterAngle = selectedCamera.shutterAngle ?? 180;
  const ndFilter = selectedCamera.ndFilter || 'None';
  const frameRate = targetShot?.frameRate ?? 24;
  const shutterSpeed = frameRate > 0 ? Math.round((360 / shutterAngle) * frameRate) : 0;

  // True when the frame carries real imagery (live feed or attached art), in
  // which case the simulated silhouettes would only get in the way.
  // Keyframes this shot can be boarded on, and the one being worked on now.
  // currentSlotKey resolves to the slot actually highlighted — captureSlot can
  // go stale when the camera switches and its waypoint keys no longer exist,
  // which used to file captures under an orphan key nothing displayed.
  const frameSlots = targetShot ? slotsOf(targetShot, selectedCamera) : [];
  const activeSlot = frameSlots.find((slot) => slot.key === captureSlot) || frameSlots[0];
  // Captures must land on a slot the board actually shows: if the picked slot
  // was omitted from the storyboard, walk outward to the nearest kept slot.
  // START_SLOT is never omitted, so it stays the final fallback.
  const resolveWriteSlotKey = (preferred: string): string => {
    if (!targetShot || openedFrame?.slotKey === preferred) return preferred;
    const startIndex = frameSlots.findIndex((slot) => slot.key === preferred);
    if (startIndex < 0) return START_SLOT;
    for (let offset = 0; offset < frameSlots.length; offset += 1) {
      if (offset > 0) {
        const behind = frameSlots[startIndex - offset];
        if (behind && !isSlotOmitted(targetShot, behind.key)) return behind.key;
      }
      const ahead = frameSlots[startIndex + offset];
      if (ahead && !isSlotOmitted(targetShot, ahead.key)) return ahead.key;
    }
    return START_SLOT;
  };
  const currentSlotKey = activeSlot ? resolveWriteSlotKey(activeSlot.key) : START_SLOT;
  const aimWaypoint = selectedCamera.path?.find((waypoint) => waypoint.id === currentSlotKey);
  const resolvedSlot = frameSlots.find((slot) => slot.key === currentSlotKey) || activeSlot;
  const shownStoryboard = resolvedSlot?.frame?.image || (targetShot ? keyFrameImage(targetShot) : undefined);
  const showsRealImage = !!liveStream || !!frozenFrame || (showStoryboard && !!shownStoryboard);

  const framingNotes = () => {
    const caption = t('canvasShot.shotOnCam', {
      label: selectedCamera.cameraLabel,
      focal,
      aspect: selectedCamera.aspectRatio,
    });
    if (sceneReady) return caption;
    const subjectNames = visibleActors.map((a) => a.actor.name || a.actor.characterLetter).join(', ');
    return t('canvasShot.inFrame', { caption, names: subjectNames || t('canvasShot.emptyFrame') });
  };

  /** Subjects inside this camera's FOV, shaped for renderSimulatedFrame. */
  const buildSimulatedSubjects = (): SimulatedSubject[] => [
    ...visibleProps.map(({ prop, normalizedX, distance }) => ({
      kind: 'prop' as const,
      label: prop.name || prop.propType,
      normalizedX,
      distance,
    })),
    ...visibleActors.map(({ actor, normalizedX, distance }) => ({
      kind: 'actor' as const,
      label: `${actor.name || actor.characterLetter} · ${formatPlanDistance(distance, activeSetup.gridSettings)}`,
      normalizedX,
      distance,
      color: actor.color || '#3b82f6',
      badge: actor.characterLetter,
    })),
  ];

  /** Capture the scene with the active framing guides. */
  const renderFinderBoardImage = (): string | null =>
    renderSimulatedFrame({
      aspectRatio,
      source: sceneReady ? sceneCanvas.current ?? undefined : undefined,
      showRuleOfThirds,
      showSafeAreas,
      showCrosshair,
      caption: `CAM ${selectedCamera.cameraLabel} · ${focal}mm · ${selectedCamera.aspectRatio || '16:9'} · ${heightLabel(selectedCamera.cameraHeight || 'Eye Level')}`,
      subjects: sceneReady ? [] : buildSimulatedSubjects(),
    });

  /**
   * "Save Framing to Shot" — and, while the live camera is running, it is also
   * the shutter: it freezes the moment and stores it as the storyboard. Image
   * and framing go into ONE updateShot call; two calls in a row would each
   * start from the same stale setup and the second would drop the first.
   */
  const handleSaveFramingToShot = async () => {
    if (!targetShot) {
      // No shot on this camera yet: capture (or create) instead of refusing.
      if (liveStream) {
        const frame = frozenFrame || grabFrame();
        if (!frame) {
          setLiveError(t('vf.notReadySave'));
          return;
        }
        setFrozenFrame(frame);
        videoRef.current?.pause();
        saveStoryboardImage(frame);
      } else {
        const image = renderFinderBoardImage();
        const ref = image ? await storeCapturedFrame(image) : null;
        addShot({
          cameraId: selectedCamera.id,
          cameraLabel: selectedCamera.cameraLabel,
          lensMm: focal,
          framingDescription: framingNotes(),
          ...(ref ? { storyboardFrames: { [START_SLOT]: { image: ref, fit: 'cover' } } } : {}),
        });
        if (ref) setShowStoryboard(true);
        if (image && !ref) setLiveError(t('vf.shotCreatedFrameFailed'));
        setSaveNote(ref
          ? t('vf.createdShotBoard', { label: selectedCamera.cameraLabel })
          : t('vf.createdShot', { label: selectedCamera.cameraLabel }));
      }
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2200);
      return;
    }

    const framing = {
      cameraId: selectedCamera.id,
      cameraLabel: selectedCamera.cameraLabel,
      lensMm: focal,
      framingDescription: targetShot.framingDescription || framingNotes(),
    };

    if (liveStream) {
      const frame = frozenFrame || grabFrame();
      if (!frame) {
        setLiveError(t('vf.notReadySave'));
        return;
      }
      setFrozenFrame(frame);
      videoRef.current?.pause();
      const image = await storeCapturedFrame(frame);
      if (!image) {
        setLiveError(t('vf.frameSaveFailed'));
        return;
      }
      // Same slot-aware path as the shutter: the still lands in the resolved
      // Frame slot (legacy mirrors included) in this same single commit.
      updateShot(targetShot.id, {
        ...framing,
        ...setFramePatch(targetShot, currentSlotKey, { image, fit: 'cover' }),
      });
      setShowStoryboard(true);
      setPhotoFeedback(true);
      setSaveNote(t('vf.storyboardFramingSaved', { number: targetShot.shotNumber }));
      setTimeout(() => setPhotoFeedback(false), 2200);
    } else {
      // Preserve existing storyboard art when saving the framing metadata.
      const existingArt = framesOf(targetShot)[currentSlotKey]?.image;
      const boardImage = existingArt ? null : renderFinderBoardImage();
      const ref = boardImage ? await storeCapturedFrame(boardImage) : null;
      if (ref) {
        updateShot(targetShot.id, {
          ...framing,
          ...setFramePatch(targetShot, currentSlotKey, { image: ref, fit: 'cover' }),
        });
        setShowStoryboard(true);
        setSaveNote(t('vf.framingBoardSaved', { number: targetShot.shotNumber }));
      } else {
        updateShot(targetShot.id, framing);
        if (boardImage) setLiveError(t('vf.framingSavedFrameFailed'));
        setSaveNote(
          existingArt
            ? t('vf.framingSavedBoardKept', { number: targetShot.shotNumber })
            : t('vf.framingSaved', { number: targetShot.shotNumber }),
        );
      }
    }
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2200);
  };

  /**
   * Grab the current live frame, cropped to the camera's aspect ratio exactly
   * as it is composed in the finder, and store it as this shot's storyboard.
   */
  /** Grab the current frame as a JPEG cropped to the camera's aspect ratio. */
  const grabFrame = (): string | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;

    const targetRatio =
      ASPECT_RATIOS.find((entry) => entry.value === (selectedCamera.aspectRatio || '16:9'))?.ratio || 16 / 9;
    const sourceRatio = video.videoWidth / video.videoHeight;

    // Centre-crop the sensor image to the framing the user sees ("cover")
    let sw = video.videoWidth;
    let sh = video.videoHeight;
    if (sourceRatio > targetRatio) sw = Math.round(video.videoHeight * targetRatio);
    else sh = Math.round(video.videoWidth / targetRatio);
    let sx = Math.round((video.videoWidth - sw) / 2);
    let sy = Math.round((video.videoHeight - sh) / 2);

    // Match the digital optical crop applied to the visible live <video>.
    // Without this, the saved storyboard would unexpectedly jump back to the
    // device camera's wide image at the moment the shutter was pressed.
    if (livePreviewFraming.scale > 1) {
      const croppedWidth = Math.max(1, Math.round(sw / livePreviewFraming.scale));
      const croppedHeight = Math.max(1, Math.round(sh / livePreviewFraming.scale));
      sx += Math.round((sw - croppedWidth) / 2);
      sy += Math.round((sh - croppedHeight) / 2);
      sw = croppedWidth;
      sh = croppedHeight;
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.min(1280, sw);
    canvas.height = Math.max(1, Math.round(canvas.width / targetRatio));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    try {
      return canvas.toDataURL('image/jpeg', 0.82);
    } catch {
      return null;
    }
  };

  /**
   * Capture freezes the finder on the exact moment that was taken and stores it
   * on the shot. Every failure says why — a silent no-op is what made this look
   * like nothing was being saved.
   */
  /**
   * Store a storyboard image on this camera's shot. If the camera has no shot
   * yet, one is created for it in the same commit — capturing must never be a
   * dead end.
   */
  /**
   * Put a captured or chosen image on the shot.
   *
   * Anything arriving as a data URL — a camera grab, a rasterised simulated
   * frame — is moved into the asset store first. Storing it inline would put
   * base64 straight into project state (rule 26), where it is re-copied into
   * every undo snapshot and every duplicate; the media pass would move it on
   * the next load anyway, so doing it here saves the round trip and keeps the
   * project small in the session it was captured.
   */
  const storeCapturedFrame = async (image: string): Promise<string | null> => {
    if (!image.startsWith('data:')) return image;
    // Decoded by hand rather than via `fetch(dataUrl)`, which some content
    // security policies block.
    const blob = dataUrlToBlob(image);
    if (!blob) return null;
    try {
      const stored = await storeImageAsset(blob, { maxSize: 1280, quality: 0.82, source: 'viewfinder' });
      return stored.assetId;
    } catch {
      return null;
    }
  };

  const saveStoryboardImage = async (image: string) => {
    const ref = await storeCapturedFrame(image);
    if (!ref) {
      setLiveError(t('vf.frameSaveFailed'));
      return;
    }
    const slotName = resolvedSlot?.label ? `${resolvedSlot.label.toLowerCase()} frame` : 'storyboard';

    if (targetShot) {
      updateShot(targetShot.id, setFramePatch(targetShot, currentSlotKey, { image: ref, fit: 'cover' }));
      setSaveNote(
        currentSlotKey === START_SLOT
          ? t('vf.savedAsStoryboard', { number: targetShot.shotNumber })
          : t('vf.savedAsSlot', { slot: slotName, number: targetShot.shotNumber })
      );
    } else {
      addShot({
        cameraId: selectedCamera.id,
        cameraLabel: selectedCamera.cameraLabel,
        lensMm: focal,
        framingDescription: framingNotes(),
        storyboardFrames: { [START_SLOT]: { image: ref, fit: 'cover' } },
      });
      setSaveNote(t('vf.createdShotStoryboard', { label: selectedCamera.cameraLabel }));
    }
    setShowStoryboard(true);
    setPhotoFeedback(true);
    setTimeout(() => setPhotoFeedback(false), 2200);
  };

  const captureLiveFrame = () => {
    setLiveError(null);

    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setLiveError(t('vf.notReadyCapture'));
      return;
    }

    const frame = grabFrame();
    if (!frame) {
      setLiveError(t('vf.frameReadFailed'));
      return;
    }

    // Freeze first, so the moment taken is on screen whatever happens next.
    setFrozenFrame(frame);
    video.pause();
    saveStoryboardImage(frame);
  };

  /**
   * Board the scene from the active virtual camera and capture slot.
   */
  const captureSimulatedFrame = () => {
    setLiveError(null);
    const image = renderFinderBoardImage();
    if (!image) {
      setLiveError(t('vf.canvasReadFailed'));
      return;
    }
    saveStoryboardImage(image);
  };

  const handleCameraPhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLiveError(null);
    // Phone photos are many megabytes — downscale before storing, otherwise the
    // project exceeds the browser's storage quota and nothing is kept.
    loadStoryboardImageFile(file)
      .then((ref) => {
        // Release the camera first. The finder hides the board while a stream
        // is running, so attaching a photo with the camera open saved it and
        // then showed the live feed exactly as before — indistinguishable from
        // the upload having failed. Choosing a photo is a decision about what
        // the finder should show, so it takes over.
        stopLiveCamera();
        saveStoryboardImage(ref);
      })
      .catch(() => setLiveError(t('vf.photoReadFailed')));
    event.target.value = '';
  };

  return (
    <div
      id="viewfinder-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-3 sm:p-6 select-none animate-in fade-in duration-200"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="viewfinder-title"
        tabIndex={-1}
        className="relative w-full max-w-5xl bg-slate-950 border border-slate-800 rounded-2xl shadow-2xl overflow-x-hidden overflow-y-auto flex flex-col max-h-[95dvh]"
      >
        {/* 1. Modal Header Bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3 bg-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="viewfinder-title" className="text-sm font-bold text-white tracking-wide uppercase">
                  {t('vf.title')}
                </h3>
                <span className="px-2 py-0.5 text-xs font-mono font-bold bg-accent text-white rounded">
                  CAM {selectedCamera.cameraLabel}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  {focal}mm • {selectedCamera.aspectRatio}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {t('vf.heightRig', { name: selectedCamera.name, height: heightLabel(selectedCamera.cameraHeight || 'Eye Level'), rig: rigLabel(selectedCamera.rigType || 'Tripod') })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Prev / Next Camera Navigator */}
            {cameras.length > 1 && (
              <div className="flex items-center border border-slate-700 rounded-lg overflow-hidden bg-slate-800">
                <button
                  onClick={() => selectViewfinderCamera(prevCamera.id)}
                  title={t('vf.prevCamera', { label: prevCamera.cameraLabel })}
                  aria-label={t('vf.prevCamera', { label: prevCamera.cameraLabel })}
                  className="p-1.5 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <select
                  value={selectedCamera.id}
                  onChange={(e) => selectViewfinderCamera(e.target.value)}
                  className="bg-transparent text-slate-200 text-xs font-mono font-bold px-2 py-1 focus:outline-none cursor-pointer"
                >
                  {cameras.map((c) => (
                    <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                      {t('vf.camOption', { label: c.cameraLabel, name: c.name, focal: c.focalLength })}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => selectViewfinderCamera(nextCamera.id)}
                  title={t('vf.nextCamera', { label: nextCamera.cameraLabel })}
                  aria-label={t('vf.nextCamera', { label: nextCamera.cameraLabel })}
                  className="p-1.5 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              onClick={closeViewfinder}
              title={t('vf.closeTheViewfinder')}
              aria-label={t('vf.closeTheViewfinder')}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2. Optical Simulated Viewfinder Screen */}
        <div className="relative flex-1 bg-black flex items-center justify-center p-2 sm:p-4 min-h-[220px] sm:min-h-[360px] overflow-hidden">
          {/* Framed Monitor Screen */}
          <div
            ref={frameRef}
            className={`relative w-full ${getAspectRatioStyle(
              selectedCamera.aspectRatio
            )} bg-slate-950 border-2 border-slate-700 shadow-2xl rounded-lg overflow-hidden flex items-center justify-center`}
          >
            {/* Live camera feed — every guide below is drawn on top of it. The
                element stays mounted while the camera runs so the stream is
                never detached by an unrelated re-render. */}
            {liveStream && (
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                onLoadedMetadata={(event) => {
                  setVideoReady(true);
                  // Some browsers ignore autoplay until play() is called explicitly
                  (event.currentTarget as HTMLVideoElement).play().catch(() => undefined);
                }}
                onCanPlay={() => setVideoReady(true)}
                data-testid="live-camera-feed"
                data-optical-scale={livePreviewFraming.scale.toFixed(3)}
                className={`absolute inset-0 w-full h-full object-cover z-[5] transition-transform duration-300 ${frozenFrame ? 'invisible' : ''}`}
                style={{ transform: `scale(${livePreviewFraming.scale})`, transformOrigin: 'center center' }}
              />
            )}

            {/* Frozen capture: the exact moment that was taken */}
            {frozenFrame && (
              <img src={frozenFrame} alt={t('vf.capturedFrame')} className="absolute inset-0 w-full h-full object-cover z-[6]" />
            )}

            {/* Attached storyboard art, shown as the frame's backing plate */}
            {!liveStream && showStoryboard && shownStoryboard && (
              <ProjectImage
                imageRef={shownStoryboard}
                alt={t('vf.storyboardForShot', { number: targetShot?.shotNumber ?? '' })}
                className="absolute inset-0 w-full h-full z-[5]"
                style={{ objectFit: resolvedSlot?.frame?.fit || 'cover' }}
              />
            )}

            <div className={`absolute inset-0 ${showsRealImage || !sceneReady ? 'invisible' : ''}`}>
              <ViewfinderScene
                setup={activeSetup}
                camera={selectedCamera}
                slotKey={currentSlotKey}
                aspectRatio={aspectRatio}
                canvasRef={sceneCanvas}
                onReady={setSceneReady}
              />
            </div>
            {!showsRealImage && !sceneReady && (
              <BlockingPreview visibleActors={visibleActors} visibleProps={visibleProps} simulatedMagnification={simulatedMagnification} grid={activeSetup.gridSettings} />
            )}

            {/* Rule of Thirds Grid Overlay */}
            {showRuleOfThirds && (
              <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 z-20">
                <div className="border-r border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-b border-white/20" />
                <div className="border-r border-white/20" />
                <div className="border-r border-white/20" />
                <div />
              </div>
            )}

            {/* Center Crosshair */}
            {showCrosshair && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-20">
                <div className="w-8 h-[1px] bg-red-500/70" />
                <div className="h-8 w-[1px] bg-red-500/70 absolute" />
                <div className="w-3 h-3 rounded-full border border-red-500/70 absolute" />
              </div>
            )}

            {/* 90% and 80% Safe Areas */}
            {showSafeAreas && (
              <>
                <div className="absolute inset-[5%] border border-yellow-400/30 rounded pointer-events-none z-20">
                  <span className="absolute top-1 left-1.5 text-[10px] font-mono text-yellow-400/50">{t('vf.actionSafe')}</span>
                </div>
                <div className="absolute inset-[10%] border border-cyan-400/30 rounded pointer-events-none z-20">
                  <span className="absolute top-1 left-1.5 text-[10px] font-mono text-cyan-400/50">{t('vf.titleSafe')}</span>
                </div>
              </>
            )}

            {opticalComparison && opticalComparison.direction !== 'same' && (
              <div className="absolute top-12 right-4 z-40 w-48 rounded-lg border border-slate-500/60 bg-black/80 p-2.5 text-[10px] font-mono text-slate-200 shadow-2xl backdrop-blur pointer-events-none" data-testid="optical-framing-comparison">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-black uppercase tracking-wide text-sky-300">{t('vf.framingChange')}</span>
                  <span className={opticalComparison.direction === 'tighter' ? 'text-amber-300' : 'text-emerald-300'}>
                    {opticalComparison.direction === 'tighter' ? t('vf.tighter') : t('vf.wider')}
                  </span>
                </div>
                <div className="relative h-20 rounded border border-slate-600 bg-slate-950/80 overflow-hidden">
                  <div
                    className="absolute left-1/2 top-1/2 h-[72%] -translate-x-1/2 -translate-y-1/2 border border-dashed border-slate-300/80"
                    style={{ width: `${opticalComparison.previousWidthPercent * 0.9}%` }}
                  >
                    <span className="absolute -top-3 left-0 text-[10px] text-slate-300">{t('vf.prev')}</span>
                  </div>
                  <div
                    className="absolute left-1/2 top-1/2 h-[72%] -translate-x-1/2 -translate-y-1/2 border-2 border-sky-400 bg-sky-400/5"
                    style={{ width: `${opticalComparison.currentWidthPercent * 0.9}%` }}
                  >
                    <span className="absolute -bottom-3 right-0 text-[10px] font-black text-sky-300">{t('vf.now')}</span>
                  </div>
                </div>
                <div className="mt-2 flex justify-between gap-2">
                  <span>{opticalReference?.focalLength}mm/{opticalReference?.sensorFormat}</span>
                  <span className="text-sky-300">{focal}mm/{selectedCamera.sensorFormat}</span>
                </div>
                <div className="mt-1 text-slate-400">
                  {t('vf.subjectsRatio', { prev: opticalComparison.previousFov.toFixed(1), current: opticalComparison.currentFov.toFixed(1), ratio: opticalComparison.magnificationRatio.toFixed(2) })}
                </div>
              </div>
            )}

            {/* Live camera: a proper shutter button, on the picture itself */}
            {liveStream && !frozenFrame && (
              <div className="absolute bottom-10 left-0 right-0 z-40 flex flex-col items-center gap-1.5">
                <button
                  onClick={captureLiveFrame}
                  title={t('vf.shutterTitle')}
                  aria-label={t('vf.shutterTitle')}
                  className={`w-14 h-14 rounded-full border-4 shadow-2xl flex items-center justify-center transition-transform active:scale-95 ${
                    videoReady
                      ? 'border-white bg-red-600 hover:bg-red-500'
                      : 'border-slate-400 bg-slate-700 cursor-wait'
                  }`}
                >
                  <Camera className="w-6 h-6 text-white" />
                </button>
                <span className="px-2 py-0.5 rounded bg-black/70 text-[10px] font-mono text-white">
                  {videoReady
                    ? t('vf.livePressCapture', { width: videoRef.current?.videoWidth || 0, height: videoRef.current?.videoHeight || 0 })
                    : t('vf.startingCamera')}
                </span>
              </div>
            )}

            {/* What the frame is showing right now */}
            {showsRealImage ? (
              <div className="absolute top-12 left-4 z-30 pointer-events-none">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                    frozenFrame ? 'bg-amber-500 text-black' : liveStream ? 'bg-red-600 text-white' : 'bg-accent text-white'
                  }`}
                >
                  {frozenFrame
                    ? t('vf.capturedSlot', { slot: resolvedSlot?.short || 'FRAME' })
                    : liveStream
                      ? `${t('vf.liveFovSim', { scale: livePreviewFraming.scale.toFixed(2) })}${livePreviewFraming.sourceLimited ? t('vf.deviceLimit') : ''}`
                      : `${t('vf.storyboardSlot', { number: targetShot?.shotNumber || '' })}${
                          resolvedSlot?.short ? ` · ${resolvedSlot.short}` : ''
                        }`}
                </span>
              </div>
            ) : (
              <span className="absolute top-12 left-4 z-30 pointer-events-none rounded bg-black/70 px-2 py-0.5 text-[10px] font-mono font-bold text-slate-100">
                {sceneReady ? t('vf.camera3d') : t('vf.blocking2d')}
              </span>
            )}

            {/* Cinematic Camera Telemetry HUD Overlay (Top) */}
            <div className="absolute top-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-emerald-400 drop-shadow z-30 pointer-events-none">
              <div className="flex items-center gap-2 bg-black/60 px-2 py-1 rounded backdrop-blur-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                <span className="font-bold text-red-400">REC [00:02:14:08]</span>
              </div>
              <div className="flex items-center gap-3 text-slate-200 bg-black/60 px-2.5 py-1 rounded backdrop-blur-xs">
                <span>FPS: {frameRate.toFixed(2)}</span>
                <span>
                  {t('vf.shutterHud', { angle: shutterAngle })} {shutterSpeed ? `(1/${shutterSpeed})` : ''}
                </span>
                <span className="text-amber-400 font-bold">{aperture}</span>
                <span>ISO: {iso}</span>
                {ndFilter !== 'None' && <span className="text-emerald-400">ND {ndFilter}</span>}
                <span className="text-sky-400 font-bold">{focal}mm</span>
              </div>
            </div>

            {/* Cinematic Camera Telemetry HUD Overlay (Bottom) */}
            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-slate-300 drop-shadow z-30 pointer-events-none">
              <div className="bg-black/60 px-2 py-0.5 rounded backdrop-blur-xs">
                <span>{t('vf.cinema', { ratio: selectedCamera.aspectRatio })}</span>
              </div>
              <div className="flex items-center gap-3 bg-black/60 px-2.5 py-0.5 rounded backdrop-blur-xs">
                <span>{t('vf.sensorHud', { sensor: selectedCamera.sensorFormat })}</span>
                <span className="text-sky-400">H-FOV: {fovAngle}°</span>
                <span>ROT: {selectedCamera.rotation}°</span>
              </div>
            </div>
          </div>
        </div>

        {liveError && (
          <div className="px-4 py-2 bg-rose-950/70 border-t border-rose-800 text-[11px] text-rose-200">
            {liveError}
          </div>
        )}

        {saveNote && !liveError && (
          <div className="px-4 py-2 bg-emerald-950/70 border-t border-emerald-800 text-[11px] text-emerald-200 flex items-center justify-between gap-2">
            <span>{saveNote}</span>
            <button
              onClick={() => setSaveNote(null)}
              title={t('vf.dismissMessage')}
              aria-label={t('vf.dismissMessage')}
              className="opacity-70 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <ViewfinderExposureControls selectedCamera={selectedCamera} targetShot={targetShot} changeOptics={changeOptics} />
        {!showsRealImage && <ViewfinderLightingControls ready={sceneReady} />}

        {/* 3. Live Optical Controls Bar */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
          {/* Quick Focal Length / Prime Lenses */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">{t('vf.lenses')}</span>
            <div className="flex items-center gap-1">
              {FOCAL_LENGTH_PRESETS.slice(0, 7).map((mm) => (
                <button
                  key={mm}
                  onClick={() => changeOptics({ focalLength: mm })}
                  className={`px-2.5 py-1 text-xs font-mono rounded-lg border transition-colors ${
                    focal === mm
                      ? 'bg-accent text-white border-sky-500 font-bold shadow-sm'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:text-white hover:border-slate-700'
                  }`}
                >
                  {mm}mm
                </button>
              ))}
            </div>
          </div>

          <CameraOrientationControls
            camera={aimWaypoint ? { ...selectedCamera, rotation: aimWaypoint.rotation ?? selectedCamera.rotation } : selectedCamera}
            tiltDisabled={!sceneReady || !!liveStream}
            onCommit={commitCurrentState}
            onPan={(rotation, record) => {
              setShowStoryboard(false);
              const patch = aimWaypoint ? {
                path: selectedCamera.path.map((waypoint) => waypoint.id === aimWaypoint.id ? { ...waypoint, rotation } : waypoint),
              } : { rotation };
              updateElement(selectedCamera.id, patch, record);
            }}
            onTilt={(tiltDeg, record) => {
              setShowStoryboard(false);
              updateElement(selectedCamera.id, { tiltDeg }, record);
            }}
          />

          {/* Guide Overlay Toggles & Framing Save */}
          <div className="flex items-center gap-2">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleCameraPhoto}
              className="hidden"
            />
            {/* Which camera keyframe is being boarded */}
            {frameSlots.length > 1 && (
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wide">{t('vf.frame')}</span>
                <div className="flex items-center rounded-lg border border-slate-700 overflow-hidden">
                  {frameSlots.map((slot) => (
                    <button
                      key={slot.key}
                      onClick={() => setCaptureSlot(slot.key)}
                      title={`${t('vf.boardFrameTitle', { slot: slotLabel(slot.label).toLowerCase() })}${
                        slot.frame?.image ? t('vf.alreadyBoarded') : ''
                      }`}
                      className={`px-2 py-1 text-[11px] font-semibold flex items-center gap-1 ${
                        currentSlotKey === slot.key
                          ? slot.short === 'END'
                            ? 'bg-amber-500 text-black'
                            : 'bg-accent text-white'
                          : 'bg-slate-950 text-slate-300'
                      }`}
                    >
                      {slotLabel(slot.label)}
                      {slot.frame?.image && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Live camera: shoot the storyboard through the finder's guides */}
            {liveStream ? (
              <>
                {frozenFrame ? (
                  <button
                    onClick={() => {
                      setFrozenFrame(null);
                      setSaveNote(null);
                      videoRef.current?.play().catch(() => undefined);
                    }}
                    title={t('vf.retakeTitle')}
                    className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg border bg-slate-950 text-slate-200 border-slate-700 hover:text-white"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>{t('vf.retake')}</span>
                  </button>
                ) : null}
                {!frozenFrame && (
                <button
                  onClick={captureLiveFrame}
                  title={
                    targetShot
                      ? t('vf.captureAsStoryboard')
                      : t('vf.captureAutoShot')
                  }
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg shadow-sm transition-colors ${
                    photoFeedback ? 'bg-emerald-700 text-white' : 'bg-accent hover:bg-accent-hover text-white'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{photoFeedback ? t('vf.storyboardAttached') : t('vf.captureFrame')}</span>
                </button>
                )}
                {!frozenFrame && (
                <button
                  onClick={() => startLiveCamera(
                    facingMode === 'environment' ? 'user' : 'environment',
                    { cameraId: selectedCamera.id, ...currentOptics },
                  )}
                  title={t('vf.switchCamera')}
                  aria-label={t('vf.switchCamera')}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border bg-slate-950 text-slate-300 border-slate-800 hover:text-white"
                >
                  <SwitchCamera className="w-3.5 h-3.5" />
                </button>
                )}
                <button
                  onClick={() => {
                    setFrozenFrame(null);
                    stopLiveCamera();
                  }}
                  title={t('vf.stopCamera')}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border bg-slate-950 text-rose-400 border-rose-500/40 hover:text-rose-300"
                >
                  <VideoOff className="w-3.5 h-3.5" />
                  <span>{t('vf.stop')}</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => startLiveCamera(
                  facingMode,
                  { cameraId: selectedCamera.id, ...currentOptics },
                )}
                title={t('vf.liveCameraTitle')}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg shadow-sm bg-accent hover:bg-accent-hover text-white"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{t('vf.liveCamera')}</span>
              </button>
            )}

            {!liveStream && (
              <button
                onClick={captureSimulatedFrame}
                title={t('vf.boardVirtualTitle')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg shadow-sm transition-colors ${
                  photoFeedback ? 'bg-emerald-700 text-white' : 'bg-accent hover:bg-accent-hover text-white'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>{photoFeedback ? t('vf.boardSaved') : t('vf.boardThisFrame')}</span>
              </button>
            )}

            <button
              onClick={() => cameraInputRef.current?.click()}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                photoFeedback
                  ? 'bg-emerald-700 text-white border-emerald-500'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:text-white'
              }`}
              title={t('vf.photoFileTitle')}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>{t('vf.photoFile')}</span>
            </button>

            {targetShot && shownStoryboard && showStoryboard && !liveStream && (
              <label className="flex items-center gap-1 text-xs text-slate-300">
                {t('vf.imageFit')}
                <select
                  className="rounded border border-slate-700 bg-slate-950 p-1"
                  value={resolvedSlot?.frame?.fit ?? 'cover'}
                  onChange={(event) => {
                    const image = resolvedSlot?.frame?.image;
                    if (!image) return;
                    const fit = event.currentTarget.value === 'contain' ? 'contain' : 'cover';
                    updateShot(targetShot.id, setFramePatch(targetShot, currentSlotKey, { image, fit }));
                  }}
                  disabled={!resolvedSlot?.frame?.image}
                >
                  <option value="cover">{t('vf.fillFrame')}</option>
                  <option value="contain">{t('vf.fitImage')}</option>
                </select>
              </label>
            )}

            {targetShot && keyFrameImage(targetShot) && !liveStream && (
              <button
                onClick={() => setShowStoryboard((shown) => !shown)}
                title={t('vf.boardToggleTitle')}
                aria-pressed={showStoryboard}
                className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                  showStoryboard
                    ? 'bg-slate-800 text-violet-300 border-violet-500/50'
                    : 'bg-slate-950 text-slate-400 border-slate-800'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{t('vf.board')}</span>
              </button>
            )}
            <button
              onClick={() => setShowRuleOfThirds(!showRuleOfThirds)}
              aria-pressed={showRuleOfThirds}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                showRuleOfThirds
                  ? 'bg-slate-800 text-sky-400 border-sky-500/50'
                  : 'bg-slate-950 text-slate-400 border-slate-800'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>{t('vf.thirds')}</span>
            </button>

            <button
              onClick={() => setShowCrosshair(!showCrosshair)}
              aria-pressed={showCrosshair}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                showCrosshair
                  ? 'bg-slate-800 text-sky-400 border-sky-500/50'
                  : 'bg-slate-950 text-slate-400 border-slate-800'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{t('vf.cross')}</span>
            </button>

            <button
              onClick={() => setShowSafeAreas(!showSafeAreas)}
              aria-pressed={showSafeAreas}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                showSafeAreas
                  ? 'bg-slate-800 text-sky-400 border-sky-500/50'
                  : 'bg-slate-950 text-slate-400 border-slate-800'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{t('vf.safe')}</span>
            </button>

            {/* Save Framing to Selected Shot */}
            <button
              onClick={handleSaveFramingToShot}
              title={
                targetShot
                  ? t('vf.saveFramingTitle')
                  : t('vf.createShotTitle')
              }
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg shadow-sm transition-colors ${
                savedFeedback
                  ? 'bg-emerald-700 text-white'
                  : 'bg-accent hover:bg-accent-hover text-white'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {savedFeedback
                  ? t('vf.savedToShot')
                  : liveStream
                    ? t('vf.captureSaveShot')
                    : t('vf.saveFramingBoard')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
