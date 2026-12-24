/** Overview of the whole flow chart. */
import React from 'react';
import { deviceColor, type ConnectionDiagram } from '../../domain/connections';
import { Minimap } from '../common/Minimap';
import type { CanvasView } from './view';

export const DiagramMinimap: React.FC<{
  diagram: ConnectionDiagram;
  bounds: { x: number; y: number; width: number; height: number } | null;
  view: CanvasView;
  size: { width: number; height: number };
  onView: (view: CanvasView) => void;
}> = ({ diagram, ...rest }) => (
  <Minimap
    {...rest}
    testId="diagram-minimap"
    label="Diagram overview map"
    items={diagram.devices.map((device) => ({
      id: device.id, x: device.x, y: device.y, width: device.width, height: device.height, fill: deviceColor(device),
    }))}
  />
);
