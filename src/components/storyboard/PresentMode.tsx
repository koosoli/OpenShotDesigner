import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Maximize, Pause, Play, X } from 'lucide-react';
import { SHOT_SIZES } from '../../constants/presets';
import { shotScriptExcerpt } from '../../domain/script/shotExcerpt';
import { buildSlides } from '../../domain/storyboard/slides';
import type { SceneSetup, ScriptLine, ScriptMark } from '../../types';
import { useDialogFocusTrap } from '../../utils/useDialogFocusTrap';
import { ProjectImage } from '../common/ProjectImage';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

const MOVEMENT_VALUE_KEYS: Record<string, I18nKey> = {
  Static: 'storyboard.movementValue.static', Pan: 'storyboard.movementValue.pan', Tilt: 'storyboard.movementValue.tilt',
  'Dolly In': 'storyboard.movementValue.dollyIn', 'Dolly Out': 'storyboard.movementValue.dollyOut',
  Tracking: 'storyboard.movementValue.tracking', Pedestal: 'storyboard.movementValue.pedestal',
  'Boom / Crane': 'storyboard.movementValue.boomCrane', Handheld: 'storyboard.movementValue.handheld',
  Steadicam: 'storyboard.movementValue.steadicam', 'Whip Pan': 'storyboard.movementValue.whipPan',
  Zoom: 'storyboard.movementValue.zoom',
};

const SPEEDS = [0.5, 1, 1.5, 2, 4];
const IDLE_MS = 2500;
const TICK_MS = 100;

interface PresentModeProps {
  setups: SceneSetup[];
  activeSetupId: string;
  startShotId?: string | null;
  omitBlankWaypoints: boolean;
  marks: readonly ScriptMark[];
  lines: readonly ScriptLine[];
  ratioOf: (setup: SceneSetup) => number;
  onClose: () => void;
}

/** Full-screen slideshow of the board, playable as an animatic. */
export const PresentMode: React.FC<PresentModeProps> = ({
  setups, activeSetupId, startShotId, omitBlankWaypoints, marks, lines, ratioOf, onClose,
}) => {
  const { t } = useLanguage();
  const slotLabel = (label: string): string => {
    if (label === 'Start') return t('storyboard.slot.start');
    if (label === 'End') return t('storyboard.slot.end');
    if (label === 'Frame') return t('storyboard.slot.frame');
    const beat = /^Beat (\d+)$/.exec(label);
    return beat ? t('storyboard.slot.beat', { number: beat[1] }) : label;
  };
  const slotShort = (short: string): string =>
    short === 'START' ? t('storyboard.slot.startShort') : short === 'END' ? t('storyboard.slot.endShort') : short;
  const movementLabel = (movement?: string): string =>
    movement && MOVEMENT_VALUE_KEYS[movement] ? t(MOVEMENT_VALUE_KEYS[movement]) : movement ?? '';
  const [scope, setScope] = useState<'scene' | 'all'>('scene');
  const slides = useMemo(
    () => buildSlides(scope === 'all' ? setups : setups.filter((setup) => setup.id === activeSetupId), omitBlankWaypoints),
    [scope, setups, activeSetupId, omitBlankWaypoints],
  );
  const [position, setPosition] = useState(() => ({
    index: Math.max(0, slides.findIndex((slide) => slide.shot.id === startShotId)),
    elapsed: 0,
  }));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [idle, setIdle] = useState(false);
  const [wake, setWake] = useState(0);
  const dialogRef = useDialogFocusTrap(true);
  const swipeStart = useRef<number | null>(null);
  const index = Math.min(position.index, Math.max(0, slides.length - 1));
  const slide = slides[index];
  const setup = setups.find((item) => item.id === slide?.setupId);
  const progress = slide ? Math.min(1, position.elapsed / slide.seconds) : 0;

  const goTo = (next: number) => setPosition({ index: Math.max(0, Math.min(slides.length - 1, next)), elapsed: 0 });

  const togglePlay = () => {
    // Play on the finished last frame starts over.
    if (!playing && index === slides.length - 1 && progress >= 1) goTo(0);
    setPlaying(!playing);
  };

  const changeScope = (next: 'scene' | 'all') => {
    const nextSlides = buildSlides(next === 'all' ? setups : setups.filter((item) => item.id === activeSetupId), omitBlankWaypoints);
    setScope(next);
    setPosition({ index: Math.max(0, nextSlides.findIndex((item) => item.id === slide?.id)), elapsed: 0 });
  };

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = ((now - last) / 1000) * speed;
      last = now;
      setPosition((current) => {
        const seconds = slides[current.index]?.seconds ?? 0;
        const elapsed = current.elapsed + delta;
        if (elapsed < seconds) return { ...current, elapsed };
        if (current.index < slides.length - 1) return { index: current.index + 1, elapsed: 0 };
        return { ...current, elapsed: seconds };
      });
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing, speed, slides]);

  const finished = index === slides.length - 1 && progress >= 1;
  if (playing && finished) setPlaying(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setIdle(true), IDLE_MS);
    return () => window.clearTimeout(timer);
  }, [wake]);

  const poke = () => {
    setIdle(false);
    setWake((value) => value + 1);
  };

  // Focus the stage rather than a button, so Space plays instead of closing.
  useEffect(() => dialogRef.current?.focus(), [dialogRef]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      poke();
      const onControl = event.target instanceof HTMLButtonElement || event.target instanceof HTMLSelectElement;
      if (event.key === 'Escape') onClose();
      else if (event.target instanceof HTMLSelectElement) return;
      else if (event.key === 'ArrowRight' || event.key === 'PageDown') goTo(index + 1);
      else if (event.key === 'ArrowLeft' || event.key === 'PageUp') goTo(index - 1);
      else if (event.key === 'Home') goTo(0);
      else if (event.key === 'End') goTo(slides.length - 1);
      else if (event.key === ' ' && !onControl) togglePlay();
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  useEffect(() => () => {
    if (document.fullscreenElement) void document.exitFullscreen?.();
  }, []);

  const shot = slide?.shot;
  const sizeInfo = SHOT_SIZES.find((entry) => entry.value === shot?.shotSize);
  const excerpt = shot ? shotScriptExcerpt(shot, marks, lines) : '';
  const chrome = `transition-opacity duration-300 ${idle ? 'opacity-0 pointer-events-none has-[:focus-visible]:opacity-100 focus-visible:opacity-100' : 'opacity-100'}`;
  const button = 'min-h-10 min-w-10 px-2 flex items-center justify-center gap-1 rounded-full text-white/85 hover:text-white hover:bg-white/15 disabled:invisible';

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('storyboard.presentation')}
      tabIndex={-1}
      onPointerMove={poke}
      className={`fixed inset-0 z-[90] bg-black text-white flex flex-col outline-none ${idle ? 'cursor-none' : ''}`}
    >
      <div className={`flex flex-wrap items-center gap-2 px-2 py-1 ${chrome}`}>
        <select
          value={scope}
          onChange={(event) => changeScope(event.target.value as 'scene' | 'all')}
          aria-label={t('storyboard.scenesToPresent')}
          className="min-h-9 rounded-lg bg-neutral-900 border border-white/20 text-white text-xs px-1"
        >
          <option value="scene">{t('storyboard.currentScene')}</option>
          <option value="all">{t('storyboard.allScenes')}</option>
        </select>
        <button type="button" className={button} onClick={togglePlay} disabled={!slide}>
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span className="text-xs">{playing ? t('storyboard.pause') : t('storyboard.play')}</span>
        </button>
        <select
          value={speed}
          onChange={(event) => setSpeed(Number(event.target.value))}
          aria-label={t('storyboard.playbackSpeed')}
          className="min-h-9 rounded-lg bg-neutral-900 border border-white/20 text-white text-xs px-1"
        >
          {SPEEDS.map((value) => <option key={value} value={value}>{value}×</option>)}
        </select>
        <span className="ml-auto text-xs text-white/60 truncate">
          {slide ? `${slide.setupName} · ${index + 1} / ${slides.length}` : ''}
        </span>
        <button
          type="button"
          className={button}
          aria-label={t('storyboard.toggleFullScreen')}
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen?.();
            else void dialogRef.current?.requestFullscreen?.();
          }}
        >
          <Maximize className="w-4 h-4" />
        </button>
        <button type="button" className={button} onClick={onClose} aria-label={t('storyboard.closePresentation')}>
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className="relative flex-1 min-h-0 touch-pan-y"
        onPointerDown={(event) => { swipeStart.current = event.clientX; poke(); }}
        onPointerUp={(event) => {
          const start = swipeStart.current;
          swipeStart.current = null;
          if (start === null) return;
          const dx = event.clientX - start;
          if (Math.abs(dx) > 50) goTo(index + (dx < 0 ? 1 : -1));
        }}
      >
        {slide ? (
          <div className="absolute inset-0 flex items-center justify-center" style={{ containerType: 'size' }}>
            <div
              className="relative bg-neutral-900"
              style={{
                width: `min(100cqw, calc(100cqh * ${setup ? ratioOf(setup) : 16 / 9}))`,
                aspectRatio: String(setup ? ratioOf(setup) : 16 / 9),
              }}
            >
              <ProjectImage
                key={slide.id}
                imageRef={slide.slot.frame?.image}
                alt={t('storyboard.slotFrameAlt', { label: slotLabel(slide.slot.label), number: slide.shot.shotNumber })}
                className="absolute inset-0 w-full h-full"
                style={{ objectFit: slide.slot.frame?.fit ?? 'cover' }}
              />
              {!slide.slot.frame?.image && (
                <span className="absolute inset-0 flex items-center justify-center text-sm text-white/40">{t('storyboard.noArtYet')}</span>
              )}
            </div>
          </div>
        ) : (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-white/60">{t('storyboard.noFramesToPresent')}</p>
        )}
        {([-1, 1] as const).map((step) => (
          <button
            key={step}
            type="button"
            aria-label={step < 0 ? t('storyboard.previousFrame') : t('storyboard.nextFrame')}
            disabled={!slides[index + step]}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => goTo(index + step)}
            className={`${button} ${chrome} absolute top-1/2 -translate-y-1/2 bg-black/50 ${step < 0 ? 'left-2' : 'right-2'}`}
          >
            {step < 0 ? <ChevronLeft className="w-6 h-6" /> : <ChevronRight className="w-6 h-6" />}
          </button>
        ))}
      </div>

      <div
        role="progressbar"
        aria-label={t('storyboard.frameProgress')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        className="h-1 bg-white/10"
      >
        <div className="h-full bg-sky-500" style={{ width: `${progress * 100}%` }} />
      </div>

      {shot && (
        <div className="shrink-0 h-[24vh] min-h-28 overflow-y-auto px-4 py-2">
          <div className="max-w-4xl mx-auto">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-mono font-bold">{shot.shotNumber}</span>
              <span className="text-sm text-white/60">
                {[sizeInfo?.code ?? shot.shotSize, movementLabel(shot.movement), shot.lensMm ? `${shot.lensMm}mm` : '', slotShort(slide.slot.short)]
                  .filter(Boolean).join(' · ')}
              </span>
              {shot.name && <span className="text-sm font-semibold">{shot.name}</span>}
            </p>
            {shot.framingDescription && <p className="mt-1 text-sm sm:text-base whitespace-pre-wrap">{shot.framingDescription}</p>}
            {excerpt && <p className="osd-script-excerpt mt-1 text-white/60" style={{ fontSize: 13 }}>{excerpt}</p>}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
};
