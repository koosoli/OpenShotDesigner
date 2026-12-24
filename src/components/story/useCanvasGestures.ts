/**
 * Zoom and pan gestures for the story canvas: two-finger pinch and pan on a
 * touch screen, and the wheel (touchpad pinch and scroll, mouse wheel). The
 * listeners are native and non-passive so the browser page never zooms.
 */
import { useEffect, useRef, type Dispatch, type PointerEvent, type RefObject, type SetStateAction } from 'react';
import { wheelIntent } from '../../utils/wheelIntent';
import { zoomViewAt, type CanvasView } from '../connections/view';

type Point = { x: number; y: number };
type SafariGesture = Event & { scale: number; clientX: number; clientY: number };

export function useCanvasGestures(
  areaRef: RefObject<HTMLDivElement | null>,
  view: CanvasView,
  setView: Dispatch<SetStateAction<CanvasView>>,
  onPinchStart: () => void,
) {
  const touches = useRef(new Map<number, Point>());
  /** Set from the second finger until every finger is lifted. */
  const pinching = useRef(false);
  const pinch = useRef<{ distance: number; mid: Point; view: CanvasView } | null>(null);

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const at = (event: { clientX: number; clientY: number }) => {
      const rect = area.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    const onWheel = (event: WheelEvent) => {
      const zooming = event.ctrlKey || event.metaKey;
      // The beat inspector scrolls normally; it still must not zoom the page.
      if (!zooming && event.target instanceof Element && event.target.closest('[data-scrolls]')) return;
      event.preventDefault();
      const intent = wheelIntent(event);
      const point = at(event);
      setView((current) => (intent.kind === 'zoom'
        ? zoomViewAt(current, point.x, point.y, intent.factor)
        : { ...current, x: current.x - intent.dx, y: current.y - intent.dy }));
    };
    // Safari reports a touchpad pinch as gesture events with a running scale.
    let scale = 1;
    const onGestureStart = (event: Event) => { event.preventDefault(); scale = 1; };
    const onGestureChange = (event: Event) => {
      event.preventDefault();
      if (touches.current.size) return; // a touch screen: the pointer pinch has it
      const gesture = event as SafariGesture;
      const factor = gesture.scale / scale;
      scale = gesture.scale;
      const point = at(gesture);
      setView((current) => zoomViewAt(current, point.x, point.y, factor));
    };
    area.addEventListener('wheel', onWheel, { passive: false });
    area.addEventListener('gesturestart', onGestureStart, { passive: false });
    area.addEventListener('gesturechange', onGestureChange, { passive: false });
    return () => {
      area.removeEventListener('wheel', onWheel);
      area.removeEventListener('gesturestart', onGestureStart);
      area.removeEventListener('gesturechange', onGestureChange);
    };
  }, [areaRef, setView]);

  const measure = () => {
    const [a, b] = [...touches.current.values()];
    const rect = areaRef.current!.getBoundingClientRect();
    return {
      distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
      mid: { x: (a.x + b.x) / 2 - rect.left, y: (a.y + b.y) / 2 - rect.top },
    };
  };

  const end = (event: PointerEvent) => {
    if (!touches.current.delete(event.pointerId)) return;
    if (touches.current.size < 2) pinch.current = null;
    if (pinching.current) event.stopPropagation();
    if (!touches.current.size) pinching.current = false;
  };

  // Capture phase, so a second finger on a beat or a button still pinches.
  return {
    onPointerDownCapture: (event: PointerEvent<HTMLDivElement>) => {
      if (event.pointerType !== 'touch') return;
      if (event.isPrimary) { touches.current.clear(); pinching.current = false; }
      touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (touches.current.size < 2) return;
      event.stopPropagation();
      event.preventDefault();
      if (touches.current.size > 2) return;
      pinching.current = true;
      pinch.current = { ...measure(), view };
      for (const id of touches.current.keys()) {
        try { event.currentTarget.setPointerCapture(id); } catch { /* the pointer is already gone */ }
      }
      onPinchStart();
    },
    onPointerMoveCapture: (event: PointerEvent) => {
      if (!touches.current.has(event.pointerId)) return;
      touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (!pinching.current) return;
      event.stopPropagation();
      const start = pinch.current;
      if (!start || touches.current.size < 2) return;
      const now = measure();
      // Zoom about where the fingers started, then carry that point with them.
      const zoomed = zoomViewAt(start.view, start.mid.x, start.mid.y, now.distance / start.distance);
      setView({ ...zoomed, x: zoomed.x + now.mid.x - start.mid.x, y: zoomed.y + now.mid.y - start.mid.y });
    },
    onPointerUpCapture: end,
    onPointerCancelCapture: end,
  };
}
