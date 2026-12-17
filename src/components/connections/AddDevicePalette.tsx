/**
 * Palette for adding a device of a given equipment kind. New devices drop
 * below the current diagram bounds, snapped to the grid, and become selected
 * so the inspector immediately shows their fields.
 */
import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { addConnectionDeviceCommand } from '../../domain/commands';
import {
  CONNECTION_DEVICE_KINDS,
  DEVICE_KIND_LABELS,
  DEVICE_KIND_PRESETS,
  DIAGRAM_GRID_SIZE,
  diagramBounds,
  snapDiagramValue,
  type ConnectionDeviceKind,
  type ConnectionDiagram,
} from '../../domain/connections';
import { errorMessage } from './fields';

interface AddDevicePaletteProps {
  diagram: ConnectionDiagram;
  onAdded: (deviceId: string) => void;
}

const spawnPoint = (diagram: ConnectionDiagram, kind: ConnectionDeviceKind): { x: number; y: number } => {
  const bounds = diagramBounds(diagram.devices, 0);
  if (!bounds) return { x: 80, y: 80 };
  const preset = DEVICE_KIND_PRESETS[kind];
  const col = diagram.devices.length % 3;
  return {
    x: snapDiagramValue(bounds.x + col * Math.max(260, preset.width + 40), DIAGRAM_GRID_SIZE),
    y: snapDiagramValue(bounds.y + bounds.height + 60, DIAGRAM_GRID_SIZE),
  };
};

export const AddDevicePalette: React.FC<AddDevicePaletteProps> = ({ diagram, onAdded }) => {
  const { runCommand } = useFloorPlan();
  const [error, setError] = useState<string | null>(null);

  const add = (kind: ConnectionDeviceKind) => {
    try {
      const point = spawnPoint(diagram, kind);
      const result = runCommand(addConnectionDeviceCommand, {
        diagramId: diagram.id,
        kind,
        options: point,
      });
      setError(null);
      if (typeof result.entityId === 'string') onAdded(result.entityId);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <section aria-label="Add device" className="space-y-2">
      <h4 className="text-xs font-semibold text-ink">Add device</h4>
      {error && (
        <p role="alert" className="text-[11px] text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-1.5">
        {CONNECTION_DEVICE_KINDS.map((kind) => {
          const label = DEVICE_KIND_LABELS[kind];
          return (
            <button
              key={kind}
              type="button"
              onClick={() => add(kind)}
              aria-label={`Add ${label}`}
              title={`Add ${label}`}
              className="min-h-8 px-2 py-1 rounded-md border border-line bg-surface text-left text-[11px] font-medium text-ink-soft hover:bg-surface-hover hover:text-ink inline-flex items-center gap-1.5"
            >
              <Plus className="w-3 h-3 shrink-0 text-accent-ink" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
