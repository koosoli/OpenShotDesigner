/** Small overview of the whole flow chart; click or drag to move the main view. */
import React, { useRef } from 'react';
import { deviceColor, type ConnectionDiagram } from '../../domain/connections';
import {
  minimapLayout, minimapToDiagram, visibleDiagramRect, viewCenteredOn, type CanvasView,
} from './view';

const MAP_WIDTH = 190;
const MAP_HEIGHT = 120;

export const DiagramMinimap: React.FC<{
  diagram: ConnectionDiagram;
  bounds: { x: number; y: number; width: number; height: number } | null;
  view: CanvasView;
  size: { width: number; height: number };
  onView: (view: CanvasView) => void;
}> = ({ diagram, bounds, view, size, onView }) => {
  const ref = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const visible = visibleDiagramRect(view, size.width, size.height);
  const layout = minimapLayout(bounds, visible, MAP_WIDTH, MAP_HEIGHT);
  const toMap = (x: number, y: number) => ({ x: (x - layout.world.x) * layout.scale + layout.offsetX, y: (y - layout.world.y) * layout.scale + layout.offsetY });

  const move = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const scaleX = MAP_WIDTH / (rect.width || MAP_WIDTH);
    const point = minimapToDiagram(layout, (event.clientX - rect.left) * scaleX, (event.clientY - rect.top) * scaleX);
    onView(viewCenteredOn(view, point, size.width, size.height));
  };
  const rectTop = toMap(visible.x, visible.y);

  return (
    <svg ref={ref} data-testid="diagram-minimap" role="img" aria-label="Diagram overview map"
      width={MAP_WIDTH} height={MAP_HEIGHT} viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      className="absolute bottom-2 right-2 z-10 cursor-pointer touch-none rounded-lg border border-line bg-surface/90 shadow-md"
      onPointerDown={(event) => { event.stopPropagation(); dragging.current = true; event.currentTarget.setPointerCapture?.(event.pointerId); move(event); }}
      onPointerMove={(event) => { if (dragging.current) move(event); }}
      onPointerUp={(event) => { dragging.current = false; event.currentTarget.releasePointerCapture?.(event.pointerId); }}
      onPointerCancel={() => { dragging.current = false; }}>
      {diagram.devices.map((device) => {
        const p = toMap(device.x, device.y);
        return <rect key={device.id} x={p.x} y={p.y} width={Math.max(2, device.width * layout.scale)}
          height={Math.max(2, device.height * layout.scale)} rx={1.5} fill={deviceColor(device)} opacity={0.85} />;
      })}
      <rect data-testid="minimap-viewport" x={rectTop.x} y={rectTop.y} width={visible.width * layout.scale} height={visible.height * layout.scale}
        fill="var(--osd-accent)" fillOpacity={0.12} stroke="var(--osd-accent)" strokeWidth={1.4} pointerEvents="none" />
    </svg>
  );
};
