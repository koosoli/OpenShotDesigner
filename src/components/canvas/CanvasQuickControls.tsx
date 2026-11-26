import { Aperture, Magnet } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useBreakpoint } from '../../utils/useMediaQuery';

const button = 'flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 shadow-md hover:bg-slate-700 aria-pressed:border-sky-400';

/** Plan-only controls sit on the plan, as icons while the plan is narrow; phones keep them in the top bar's More menu. */
export function CanvasQuickControls() {
  const { activeSetup, setGridSettings, openViewfinder } = useFloorPlan();
  const { isCompact } = useBreakpoint();
  if (isCompact) return null;
  const snap = activeSetup?.gridSettings?.snap ?? true;
  return <>
    <button type="button" className={button} aria-pressed={snap} aria-label="Snap to grid"
      title={snap ? 'Snap to grid: on' : 'Snap to grid: off'} onClick={() => setGridSettings({ snap: !snap })}>
      <Magnet className="size-3.5" aria-hidden="true" />
      <span className="hidden @2xl/plan:inline">Snap</span>
    </button>
    <button type="button" className={button} aria-label="Viewfinder" title="Simulate the camera viewfinder"
      onClick={() => openViewfinder()}>
      <Aperture className="size-3.5" aria-hidden="true" />
      <span className="hidden @2xl/plan:inline">Viewfinder</span>
    </button>
  </>;
}
