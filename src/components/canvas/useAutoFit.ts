import { useEffect, useRef, type RefObject } from 'react';

interface View { scale: number; x: number; y: number }

const same = (a: View, b: View) =>
  Math.abs(a.scale - b.scale) < 1e-6 && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;

/**
 * Fit the plan when it is opened, and keep it fitted while the canvas changes
 * size around it: a panel
 * opening beside it, the navigator collapsing, the window resizing.
 *
 * Only while the view is still the one the last automatic fit produced. Once
 * the person has zoomed or panned, the view is theirs and is left alone.
 */
export function useAutoFit(
  container: RefObject<HTMLElement | null>,
  fit: () => void,
  view: View,
  enabled: boolean,
  /** Changes when another plan is shown; it is fitted once it has been laid out. */
  planKey: string,
): void {
  const fitRef = useRef(fit);
  fitRef.current = fit;
  const viewRef = useRef(view);
  viewRef.current = view;
  const fitted = useRef<View | null>(null);

  // Fit each plan as it is opened. The key carries the project as well as the
  // setup: two projects made from the same template share their setup ids.
  useEffect(() => {
    if (!enabled) return;
    let settle = 0;
    const frame = requestAnimationFrame(() => {
      fitRef.current();
      settle = requestAnimationFrame(() => { fitted.current = { ...viewRef.current }; });
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(settle);
    };
  }, [enabled, planKey]);

  useEffect(() => {
    const element = container.current;
    if (!enabled || !element || typeof ResizeObserver === 'undefined') return;
    let width = element.clientWidth;
    let height = element.clientHeight;
    let frame = 0;
    let settle = 0;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width && element.clientHeight === height) return;
      width = element.clientWidth;
      height = element.clientHeight;
      if (fitted.current && !same(fitted.current, viewRef.current)) return;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(settle);
      frame = requestAnimationFrame(() => {
        fitRef.current();
        // Read the fitted view back once React has applied it.
        settle = requestAnimationFrame(() => { fitted.current = { ...viewRef.current }; });
      });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(settle);
    };
  }, [container, enabled]);
}
