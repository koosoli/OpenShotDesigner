import { useRef, type PointerEvent } from 'react';
import { getViewfinderTilt, MAX_CAMERA_TILT_DEG } from '../../domain/camera/viewfinderScene';
import type { CameraElement } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';

interface Props {
  camera: CameraElement;
  tiltDisabled: boolean;
  onPan: (degrees: number, record?: boolean) => void;
  onTilt: (degrees: number | null, record?: boolean) => void;
  onCommit: () => void;
}

function Axis({ label, min, max, value, disabled, precision, onChange, onCommit }: {
  label: string;
  min: number;
  max: number;
  value: number;
  disabled?: boolean;
  precision: number;
  onChange: (degrees: number, record?: boolean) => void;
  onCommit: () => void;
}) {
  const { t } = useLanguage();
  const drag = useRef<{ pointerId: number; x: number; start: number; last: number } | null>(null);
  const finish = (event: PointerEvent<HTMLInputElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    if (drag.current.start !== drag.current.last) onCommit();
    drag.current = null;
  };
  return (
    <label className="flex items-center gap-2 text-xs text-slate-300">
      <span>{label}</span>
      <input type="range" min={min} max={max} step="any" value={value} disabled={disabled}
        title={precision < 1 ? t('vf.dragFraming') : undefined}
        className="w-24 touch-none accent-sky-500 cursor-pointer disabled:cursor-default"
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
        onKeyDown={(event) => {
          const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key];
          if (direction === undefined) return;
          event.preventDefault();
          onChange(Math.max(min, Math.min(max, value + direction * precision)));
        }}
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary || precision === 1) return;
          event.preventDefault();
          event.currentTarget.focus();
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { pointerId: event.pointerId, x: event.clientX, start: value, last: value };
        }}
        onPointerMove={(event) => {
          const active = drag.current;
          if (!active || active.pointerId !== event.pointerId) return;
          const range = max - min;
          const position = active.start + (event.clientX - active.x) * range * precision / event.currentTarget.offsetWidth;
          const next = min === 0 ? ((position % range) + range) % range : Math.max(min, Math.min(max, position));
          if (next === active.last) return;
          active.last = next;
          onChange(next, false);
        }}
        onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
      />
      <span aria-hidden="true" className="w-12 font-mono text-sky-400">{Number(value.toFixed(2))}°</span>
    </label>
  );
}

export function CameraOrientationControls({ camera, tiltDisabled, onPan, onTilt, onCommit }: Props) {
  const { t } = useLanguage();
  const precision = camera.focalLength > 35 ? Math.max(0.01, 35 / camera.focalLength) : 1;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Axis label={t('vf.pan')} min={0} max={360} value={((camera.rotation % 360) + 360) % 360}
        onChange={onPan} precision={precision} onCommit={onCommit} />
      <Axis label={t('vf.tilt')} min={-MAX_CAMERA_TILT_DEG} max={MAX_CAMERA_TILT_DEG} value={getViewfinderTilt(camera)}
        disabled={tiltDisabled} onChange={onTilt} precision={precision} onCommit={onCommit} />
      {camera.tiltDeg != null && (
        <button type="button" onClick={() => onTilt(null)} disabled={tiltDisabled} title={t('vf.resetTiltTitle')}
          className="rounded px-1.5 py-1 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50">
          {t('vf.resetTilt')}
        </button>
      )}
    </div>
  );
}
