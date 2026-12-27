import { useFloorPlan } from '../../context/FloorPlanContext';
import type { CameraElement, Shot } from '../../types';
import type { OpticalSetting } from '../../domain/camera/opticalComparison';
import { APERTURES, ASPECT_RATIOS, FRAME_RATES, ISO_VALUES, ND_FILTERS, SENSOR_FORMATS, SHUTTER_ANGLES } from '../../constants/presets';
import { useLanguage } from '../../i18n/LanguageContext';
const CAMERA_HEIGHTS: NonNullable<CameraElement['cameraHeight']>[] = [
  'Ground',
  'Knee',
  'Waist',
  'Eye Level',
  'High',
  'Low Angle',
  'High Angle',
  'Overhead / Bird\'s Eye',
  'Dutch Angle',
];

const CAMERA_HEIGHT_LABEL_KEYS: Record<NonNullable<CameraElement['cameraHeight']>, 'vf.heightGround' | 'vf.heightKnee' | 'vf.heightWaist' | 'vf.heightEyeLevel' | 'vf.heightHigh' | 'vf.heightLowAngle' | 'vf.heightHighAngle' | 'vf.heightOverhead' | 'vf.heightDutch' | 'vf.heightBirdsEye' | 'vf.heightWormsEye'> = {
  Ground: 'vf.heightGround',
  Knee: 'vf.heightKnee',
  Waist: 'vf.heightWaist',
  'Eye Level': 'vf.heightEyeLevel',
  High: 'vf.heightHigh',
  'Low Angle': 'vf.heightLowAngle',
  'High Angle': 'vf.heightHighAngle',
  "Overhead / Bird's Eye": 'vf.heightOverhead',
  'Dutch Angle': 'vf.heightDutch',
  "Bird's Eye": 'vf.heightBirdsEye',
  "Worm's Eye": 'vf.heightWormsEye',
};

const hudSelect =
  'bg-slate-950 border border-slate-800 text-slate-200 rounded-md px-1.5 py-0.5 text-xs font-mono focus:outline-none focus:border-sky-500 cursor-pointer';

interface Props { selectedCamera: CameraElement; targetShot: Shot | undefined; changeOptics: (next: Partial<OpticalSetting>) => void }

export function ViewfinderExposureControls({ selectedCamera, targetShot, changeOptics }: Props) {
  const { t } = useLanguage();
  const { updateElement, updateShot } = useFloorPlan();
  const aperture = selectedCamera.aperture || 'f/2.8';
  const iso = selectedCamera.iso ?? 800;
  const shutterAngle = selectedCamera.shutterAngle ?? 180;
  const ndFilter = selectedCamera.ndFilter || 'None';
  const frameRate = targetShot?.frameRate ?? 24;
  return (<>
        {/* 3a. Exposure & recording settings — everything on the HUD is editable */}
        <div className="px-4 py-2 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <span className="text-slate-400 font-medium">{t('vf.exposure')}</span>

          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">{t('vf.iris')}</span>
            <select
              value={aperture}
              onChange={(e) => updateElement(selectedCamera.id, { aperture: e.target.value })}
              className={hudSelect}
            >
              {APERTURES.map((value) => (
                <option key={value} value={value} className="bg-slate-900">
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">ISO</span>
            <select
              value={iso}
              onChange={(e) => updateElement(selectedCamera.id, { iso: Number(e.target.value) })}
              className={hudSelect}
            >
              {ISO_VALUES.map((value) => (
                <option key={value} value={value} className="bg-slate-900">
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">{t('vf.shutter')}</span>
            <select
              value={shutterAngle}
              onChange={(e) => updateElement(selectedCamera.id, { shutterAngle: Number(e.target.value) })}
              className={hudSelect}
            >
              {SHUTTER_ANGLES.map((value) => (
                <option key={value} value={value} className="bg-slate-900">
                  {value}°
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">FPS</span>
            <select
              value={frameRate}
              onChange={(e) => targetShot && updateShot(targetShot.id, { frameRate: Number(e.target.value) })}
              disabled={!targetShot}
              title={targetShot ? t('vf.frameRateTitle') : t('vf.noShotYet')}
              className={`${hudSelect} ${targetShot ? '' : 'opacity-40 cursor-not-allowed'}`}
            >
              {FRAME_RATES.map((value) => (
                <option key={value} value={value} className="bg-slate-900">
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">ND</span>
            <select
              value={ndFilter}
              onChange={(e) => updateElement(selectedCamera.id, { ndFilter: e.target.value })}
              className={hudSelect}
            >
              {ND_FILTERS.map((value) => (
                <option key={value} value={value} className="bg-slate-900">
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">{t('vf.sensor')}</span>
            <select
              value={selectedCamera.sensorFormat}
              onChange={(e) => changeOptics({ sensorFormat: e.target.value as CameraElement['sensorFormat'] })}
              className={hudSelect}
            >
              {SENSOR_FORMATS.map((entry) => (
                <option key={entry.value} value={entry.value} className="bg-slate-900">
                  {entry.value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">{t('vf.ratio')}</span>
            <select
              value={selectedCamera.aspectRatio}
              onChange={(e) =>
                updateElement(selectedCamera.id, { aspectRatio: e.target.value as CameraElement['aspectRatio'] })
              }
              className={hudSelect}
            >
              {ASPECT_RATIOS.map((entry) => (
                <option key={entry.value} value={entry.value} className="bg-slate-900">
                  {entry.value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">{t('inspector.height')}</span>
            <select
              value={selectedCamera.cameraHeight || 'Eye Level'}
              onChange={(e) =>
                updateElement(selectedCamera.id, { cameraHeight: e.target.value as CameraElement['cameraHeight'] })
              }
              className={hudSelect}
            >
              {CAMERA_HEIGHTS.map((value) => (
                <option key={value} value={value} className="bg-slate-900">
                  {t(CAMERA_HEIGHT_LABEL_KEYS[value])}
                </option>
              ))}
            </select>
          </label>
        </div>


</>);
}
