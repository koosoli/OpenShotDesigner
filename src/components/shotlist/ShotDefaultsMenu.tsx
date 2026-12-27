import React, { useCallback, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { ASPECT_RATIOS, SENSOR_FORMATS } from '../../constants/presets';
import { setShotDefaultsCommand } from '../../domain/commands/shotDefaults';
import { CAMERA_PRESETS, SHOT_NUMBER_STYLES, type ShotDefaults } from '../../domain/shots/defaults';
import { useDismiss } from '../common/useDismiss';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

const NUMBER_STYLE_KEYS: Record<string, I18nKey> = {
  scene_slash_number: 'shotlist.numberStyle.scene_slash_number',
  scene_alphabetic: 'shotlist.numberStyle.scene_alphabetic',
  numeric: 'shotlist.numberStyle.numeric',
  alphabetic: 'shotlist.numberStyle.alphabetic',
};
const PRESET_KEYS: Record<string, I18nKey> = {
  cinema: 'shotlist.preset.cinema', broadcast: 'shotlist.preset.broadcast', vertical: 'shotlist.preset.vertical',
};

const FRAME_RATES = [23.976, 24, 25, 29.97, 30, 48, 50, 60];
const field = 'mt-0.5 w-full rounded border border-line-strong bg-field px-1.5 py-1 text-[11px] text-ink';

/** Numbering style and camera settings that new shots start with. */
export const ShotDefaultsMenu: React.FC = () => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, useCallback(() => setOpen(false), []), ref);
  const defaults = project.shotDefaults ?? {};
  const set = (patch: Partial<ShotDefaults>) =>
    runCommand(setShotDefaultsCommand, { defaults: { ...defaults, ...patch } }, { domain: 'project' });
  const matching = CAMERA_PRESETS.find((preset) =>
    (Object.entries(preset.values) as Array<[keyof ShotDefaults, unknown]>).every(([key, value]) => defaults[key] === value));

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        title={t('shotlist.defaultsTitle')}
        className="flex items-center gap-1 px-1.5 py-0.5 border rounded text-[11px] font-medium bg-raised hover:bg-surface-hover text-ink-soft border-line-strong"
      >
        <Camera className="w-3 h-3 text-accent-ink" /> {t('shotlist.defaults')}
      </button>
      {open && (
        <div role="dialog" aria-label={t('shotlist.defaults')} className="absolute left-0 top-full mt-1 z-50 w-60 rounded-lg border border-line bg-raised p-2 shadow-xl space-y-1.5 text-[11px] font-semibold text-ink-muted">
          <label className="block">{t('shotlist.numbering')}
            <select className={field} value={defaults.numberStyle ?? ''} onChange={(event) => set({ numberStyle: SHOT_NUMBER_STYLES.find((style) => style.id === event.target.value)?.id })}>
              <option value="">{t('shotlist.numberingDefault')}</option>
              {SHOT_NUMBER_STYLES.map((style) => <option key={style.id} value={style.id}>{t('shotlist.numberStyleOption', { label: NUMBER_STYLE_KEYS[style.id] ? t(NUMBER_STYLE_KEYS[style.id]) : style.label, sample: style.sample })}</option>)}
            </select>
          </label>
          <label className="block">{t('shotlist.cameraPreset')}
            <select className={field} value={matching?.id ?? ''} onChange={(event) => {
              const preset = CAMERA_PRESETS.find((item) => item.id === event.target.value);
              set(preset ? preset.values : { aspectRatio: undefined, frameRate: undefined, lensMm: undefined, sensorFormat: undefined });
            }}>
              <option value="">{matching || Object.keys(defaults).every((key) => key === 'numberStyle') ? t('shotlist.builtIn') : t('shotlist.custom')}</option>
              {CAMERA_PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{PRESET_KEYS[preset.id] ? t(PRESET_KEYS[preset.id]) : preset.label}</option>)}
            </select>
          </label>
          <label className="block">{t('shotlist.aspectRatio')}
            <select className={field} value={defaults.aspectRatio ?? ''} onChange={(event) => set({ aspectRatio: ASPECT_RATIOS.find((item) => item.value === event.target.value)?.value })}>
              <option value="">{t('shotlist.builtIn')}</option>
              {ASPECT_RATIOS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className="block">{t('shotlist.frameRate')}
            <select className={field} value={defaults.frameRate ?? ''} onChange={(event) => set({ frameRate: Number(event.target.value) || undefined })}>
              <option value="">{t('shotlist.frameRateBuiltIn')}</option>
              {FRAME_RATES.map((rate) => <option key={rate} value={rate}>{rate} fps</option>)}
            </select>
          </label>
          <label className="block">{t('shotlist.lensMm')}
            <input type="number" min={1} className={field} value={defaults.lensMm ?? ''} placeholder="35" onChange={(event) => set({ lensMm: Number(event.target.value) > 0 ? Number(event.target.value) : undefined })} />
          </label>
          <label className="block">{t('shotlist.sensor')}
            <select className={field} value={defaults.sensorFormat ?? ''} onChange={(event) => set({ sensorFormat: SENSOR_FORMATS.find((item) => item.value === event.target.value)?.value })}>
              <option value="">{t('shotlist.builtIn')}</option>
              {SENSOR_FORMATS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
        </div>
      )}
    </div>
  );
};
