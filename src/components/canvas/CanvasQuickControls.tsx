import { Aperture, Magnet } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useBreakpoint } from '../../utils/useMediaQuery';
import { useLanguage } from '../../i18n/LanguageContext';

const button = 'flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 shadow-md hover:bg-slate-700 aria-pressed:border-sky-400';

/** Plan-only controls sit on the plan, as icons while the plan is narrow; phones keep them in the top bar's More menu. */
export function CanvasQuickControls() {
  const { activeSetup, setGridSettings, openViewfinder } = useFloorPlan();
  const { isCompact } = useBreakpoint();
  const { t } = useLanguage();
  if (isCompact) return null;
  const snap = activeSetup?.gridSettings?.snap ?? true;
  return <>
    <button type="button" className={button} aria-pressed={snap} aria-label={t('top.snapGrid')}
      title={snap ? t('canvasShot.snapGridOn') : t('canvasShot.snapGridOff')} onClick={() => setGridSettings({ snap: !snap })}>
      <Magnet className="size-3.5" aria-hidden="true" />
      <span className="hidden @lg/plan:inline">{t('canvasShot.snap')}</span>
    </button>
    <button type="button" className={button} aria-label={t('top.viewfinder')} title={t('canvasShot.simulateViewfinder')}
      onClick={() => openViewfinder()}>
      <Aperture className="size-3.5" aria-hidden="true" />
      <span className="hidden @lg/plan:inline">{t('top.viewfinder')}</span>
    </button>
  </>;
}
