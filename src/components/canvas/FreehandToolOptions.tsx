import React from 'react';
import { Highlighter, Minus, Pencil } from 'lucide-react';
import { getFreehandStrokeAppearance } from '../../domain/plan';
import type { FreehandToolSettings, FreehandToolStyle } from '../../domain/plan';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

interface FreehandToolOptionsProps {
  settings: FreehandToolSettings;
  isLight: boolean;
  onChange: (settings: FreehandToolSettings) => void;
}

const COLOR_PRESETS: { value: string; labelKey: I18nKey }[] = [
  { value: '#f59e0b', labelKey: 'inspector.amber' },
  { value: '#ef4444', labelKey: 'canvasShot.colorRed' },
  { value: '#ec4899', labelKey: 'inspector.pink' },
  { value: '#8b5cf6', labelKey: 'canvasShot.colorViolet' },
  { value: '#0ea5e9', labelKey: 'canvasShot.colorBlue' },
  { value: '#14b8a6', labelKey: 'canvasShot.colorTeal' },
  { value: '#22c55e', labelKey: 'canvasShot.colorGreen' },
  { value: '#f8fafc', labelKey: 'inspector.white2' },
];

export const FreehandToolOptions: React.FC<FreehandToolOptionsProps> = ({ settings, isLight, onChange }) => {
  const { t } = useLanguage();
  const preview = getFreehandStrokeAppearance(settings);
  const setStyle = (toolStyle: FreehandToolStyle) => {
    onChange({
      ...settings,
      toolStyle,
      opacity: toolStyle === 'highlighter' ? 0.35 : 1,
    });
  };

  return (
    <section
      aria-label={t('canvasShot.freeDrawOptions')}
      onPointerDown={(event) => event.stopPropagation()}
      className={`absolute top-3 left-3 z-30 w-[min(620px,calc(100%-24px))] rounded-xl border shadow-2xl backdrop-blur-md p-2.5 select-none ${
        isLight
          ? 'bg-white/95 border-slate-200 text-slate-800'
          : 'bg-slate-900/95 border-slate-700 text-slate-100'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className={`flex rounded-lg p-0.5 bg-surface-muted`}>
          <button
            type="button"
            aria-pressed={settings.toolStyle === 'pen'}
            onClick={() => setStyle('pen')}
            className={`h-8 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              settings.toolStyle === 'pen'
                ? 'bg-accent text-white shadow-sm'
                : isLight ? 'text-slate-600 hover:bg-white' : 'text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" /> {t('storyboard.tool.pen')}
          </button>
          <button
            type="button"
            aria-pressed={settings.toolStyle === 'highlighter'}
            onClick={() => setStyle('highlighter')}
            className={`h-8 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              settings.toolStyle === 'highlighter'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : isLight ? 'text-slate-600 hover:bg-white' : 'text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Highlighter className="w-3.5 h-3.5" /> {t('canvasShot.highlighter')}
          </button>
        </div>

        <div className="flex items-center gap-1" aria-label={t('canvasShot.drawingColorPresets')}>
          {COLOR_PRESETS.map((preset) => (
            <button
              type="button"
              key={preset.value}
              title={t(preset.labelKey)}
              aria-label={t('canvasShot.drawingColor', { color: t(preset.labelKey) })}
              aria-pressed={settings.color.toLowerCase() === preset.value}
              onClick={() => onChange({ ...settings, color: preset.value })}
              className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${
                settings.color.toLowerCase() === preset.value
                  ? 'border-sky-500 ring-2 ring-sky-500/30 scale-110'
                  : isLight ? 'border-white shadow-sm' : 'border-slate-700'
              }`}
              style={{ backgroundColor: preset.value }}
            />
          ))}
          <label
            title={t('canvasShot.customDrawingColor')}
            className={`relative w-7 h-7 rounded-lg border cursor-pointer overflow-hidden ${
              'border-line-strong'
            }`}
          >
            <input
              type="color"
              aria-label={t('canvasShot.customDrawingColor')}
              value={settings.color}
              onChange={(event) => onChange({ ...settings, color: event.target.value })}
              className="absolute inset-[-4px] w-10 h-10 cursor-pointer"
            />
          </label>
        </div>

        <label className="flex items-center gap-2 min-w-[160px] text-[11px] font-semibold">
          <Minus className="w-4 h-4" />
          <span className="whitespace-nowrap">{t('canvasShot.sizePx', { n: settings.strokeWidth })}</span>
          <input
            type="range"
            aria-label={t('canvasShot.freeDrawThickness')}
            min="1"
            max="16"
            step="1"
            value={settings.strokeWidth}
            onChange={(event) => onChange({ ...settings, strokeWidth: Number(event.target.value) })}
            className="w-24 accent-sky-500"
          />
        </label>

        <label className="flex items-center gap-2 min-w-[150px] text-[11px] font-semibold">
          <span className="whitespace-nowrap">{t('canvasShot.opacityPercent', { n: Math.round(settings.opacity * 100) })}</span>
          <input
            type="range"
            aria-label={t('canvasShot.freeDrawOpacity')}
            min="10"
            max="100"
            step="5"
            value={Math.round(settings.opacity * 100)}
            onChange={(event) => onChange({ ...settings, opacity: Number(event.target.value) / 100 })}
            className="w-24 accent-sky-500"
          />
        </label>

        <svg width="72" height="24" viewBox="0 0 72 24" aria-label={t('canvasShot.brushPreview')} className="rounded-md overflow-visible">
          <line
            x1="5"
            y1="12"
            x2="67"
            y2="12"
            stroke={settings.color}
            strokeWidth={Math.min(20, preview.strokeWidth)}
            strokeOpacity={preview.opacity}
            strokeLinecap="round"
          />
        </svg>
      </div>
    </section>
  );
};
