/**
 * Editing the selected device: identity, box size, notes, and its ports.
 *
 * Every change is a domain command; the component only parses input and asks
 * for confirmation before a delete that would cascade to cables.
 */
import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import {
  addConnectionPortCommand,
  removeConnectionDeviceCommand,
  removeConnectionPortCommand,
  updateConnectionDeviceCommand,
  updateConnectionPortCommand,
} from '../../domain/commands';
import {
  cableReferencesDevice,
  cableReferencesPort,
  CONNECTION_DEVICE_KINDS,
  CONNECTION_PORT_DIRECTIONS,
  CONNECTION_PORT_SIDES,
  CONNECTOR_LABELS,
  CONNECTOR_ORDER,
  DEVICE_COLOR_PALETTE,
  DEVICE_KIND_COLORS,
  DEVICE_KIND_LABELS,
  deviceColor,
  DEVICE_KIND_PRESETS,
  MIN_DEVICE_HEIGHT,
  MIN_DEVICE_WIDTH,
  PORT_DIRECTION_LABELS,
  PORT_SIDE_LABELS,
  SIGNAL_TYPE_META,
  SIGNAL_TYPE_ORDER,
  type ConnectionDiagram,
  type ConnectionDiagramDevice,
  type ConnectionDiagramPort,
  type ConnectionDeviceKind,
  type ConnectionPortDirection,
  type ConnectionPortSide,
} from '../../domain/connections';
import type { ConnectorType, SignalType } from '../../domain/cable';
import type { CommandResult } from '../../domain/commands/types';
import type { Project } from '../../types';
import { DraftField, LABEL_CLASS, SelectField, errorMessage } from './fields';

interface DeviceEditorProps {
  diagram: ConnectionDiagram;
  device: ConnectionDiagramDevice;
  onDeleted: () => void;
}

const uniquePortName = (base: string, ports: readonly ConnectionDiagramPort[]): string => {
  const taken = (name: string) => ports.some((port) => port.name.toLowerCase() === name.toLowerCase());
  if (!taken(base)) return base;
  let n = 2;
  while (taken(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
};

const parseOptionalSize = (raw: string): number | undefined => {
  if (raw.trim() === '') return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
};

export const DeviceEditor: React.FC<DeviceEditorProps> = ({ diagram, device, onDeleted }) => {
  const { runCommand } = useFloorPlan();
  const { confirm } = useDialogs();
  const [error, setError] = useState<string | null>(null);

  /** Run a command, keeping failures visible in the editor. */
  const run = <TInput,>(
    command: (project: Project, input: TInput) => CommandResult,
    input: TInput,
  ): boolean => {
    try {
      runCommand(command, input);
      setError(null);
      return true;
    } catch (caught) {
      setError(errorMessage(caught));
      return false;
    }
  };

  const updateDevice = (
    updates: Partial<Pick<ConnectionDiagramDevice, 'label' | 'subtitle' | 'kind' | 'width' | 'height' | 'notes' | 'color'>>,
  ): boolean =>
    run(updateConnectionDeviceCommand, { diagramId: diagram.id, deviceId: device.id, updates });

  const updatePort = (
    portId: string,
    updates: Partial<Pick<ConnectionDiagramPort, 'name' | 'connectorType' | 'signalType' | 'direction' | 'side'>>,
  ): boolean =>
    run(updateConnectionPortCommand, {
      diagramId: diagram.id,
      deviceId: device.id,
      portId,
      updates,
    });

  const deletePort = async (port: ConnectionDiagramPort) => {
    const attached = diagram.cables.filter((cable) => cableReferencesPort(cable, device.id, port.id)).length;
    if (attached > 0) {
      const approved = await confirm({
        title: `Delete port ${port.name}?`,
        message: `This port has ${attached} attached cable${attached === 1 ? '' : 's'}. Deleting the port removes ${attached === 1 ? 'that cable' : 'those cables'} too.`,
        confirmLabel: 'Delete port',
        danger: true,
      });
      if (!approved) return;
    }
    run(removeConnectionPortCommand, {
      diagramId: diagram.id,
      deviceId: device.id,
      portId: port.id,
    });
  };

  const deleteDevice = async () => {
    const attached = diagram.cables.filter((cable) => cableReferencesDevice(cable, device.id)).length;
    if (attached > 0) {
      const approved = await confirm({
        title: `Delete ${device.label}?`,
        message: `This device has ${attached} attached cable${attached === 1 ? '' : 's'}. Deleting it removes ${attached === 1 ? 'that cable' : 'those cables'} too.`,
        confirmLabel: 'Delete device',
        danger: true,
      });
      if (!approved) return;
    }
    try {
      runCommand(removeConnectionDeviceCommand, { diagramId: diagram.id, deviceId: device.id });
      setError(null);
      onDeleted();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  const addPort = () => {
    const presets = DEVICE_KIND_PRESETS[device.kind]?.ports ?? [];
    const preset = presets.length > 0 ? presets[device.ports.length % presets.length] : undefined;
    const fallback = {
      name: `PORT ${device.ports.length + 1}`,
      connectorType: 'BNC' as ConnectorType,
      signalType: 'SDI' as SignalType,
      direction: 'input' as ConnectionPortDirection,
      side: 'right' as ConnectionPortSide,
    };
    const chosen = preset ?? fallback;
    run(addConnectionPortCommand, {
      diagramId: diagram.id,
      deviceId: device.id,
      name: uniquePortName(chosen.name, device.ports),
      connectorType: chosen.connectorType,
      signalType: chosen.signalType,
      direction: chosen.direction,
      side: chosen.side,
    });
  };

  return (
    <section aria-label={`Edit device ${device.label}`} className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-ink truncate">Device</h4>
        <button
          type="button"
          onClick={() => void deleteDevice()}
          aria-label={`Delete device ${device.label}`}
          title="Delete device"
          className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-red-200 dark:border-red-900 text-[11px] font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete
        </button>
      </div>

      {error && (
        <p role="alert" className="text-[11px] text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      <DraftField
        label="Label"
        value={device.label}
        onCommit={(next) => {
          const label = next.trim();
          if (!label) return false;
          return updateDevice({ label });
        }}
      />
      <DraftField
        label="Subtitle"
        value={device.subtitle ?? ''}
        placeholder="Optional role or note"
        onCommit={(next) => updateDevice({ subtitle: next.trim() || undefined })}
      />
      <div className="grid grid-cols-2 gap-2">
        <SelectField
          label="Kind"
          value={device.kind}
          onChange={(next) => updateDevice({ kind: next as ConnectionDeviceKind })}
        >
          {CONNECTION_DEVICE_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {DEVICE_KIND_LABELS[kind]}
            </option>
          ))}
        </SelectField>
        <div className="grid grid-cols-2 gap-1.5">
          <DraftField
            label="Width"
            type="number"
            min={MIN_DEVICE_WIDTH}
            step={10}
            value={String(device.width)}
            onCommit={(raw) => {
              const value = parseOptionalSize(raw);
              if (value === undefined || value < MIN_DEVICE_WIDTH) return false;
              return updateDevice({ width: value });
            }}
          />
          <DraftField
            label="Height"
            type="number"
            min={MIN_DEVICE_HEIGHT}
            step={10}
            value={String(device.height)}
            onCommit={(raw) => {
              const value = parseOptionalSize(raw);
              if (value === undefined || value < MIN_DEVICE_HEIGHT) return false;
              return updateDevice({ height: value });
            }}
          />
        </div>
      </div>
      <fieldset className="space-y-1.5">
        <legend className={LABEL_CLASS}>Colour</legend>
        <div className="flex flex-wrap items-center gap-1.5">
          {DEVICE_COLOR_PALETTE.map((swatch) => {
            const active = deviceColor(device) === swatch.color;
            return (
              <button
                key={swatch.color}
                type="button"
                onClick={() => updateDevice({ color: swatch.color })}
                aria-label={`Colour ${swatch.name}`}
                aria-pressed={active}
                title={swatch.name}
                className={`h-6 w-6 rounded-md border-2 transition-transform ${
                  active ? 'border-ink scale-110' : 'border-transparent hover:scale-110'
                }`}
                style={{ backgroundColor: swatch.color }}
              />
            );
          })}
          <label className="relative h-6 w-6 rounded-md border border-line overflow-hidden cursor-pointer" title="Custom colour">
            <span className="sr-only">Custom colour</span>
            <input
              type="color"
              value={deviceColor(device)}
              onChange={(event) => updateDevice({ color: event.target.value })}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            <span aria-hidden="true" className="block h-full w-full text-center text-[11px] leading-6 text-ink-muted">+</span>
          </label>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-ink-muted">
          <span>{device.color ? 'Custom colour' : `Default for ${DEVICE_KIND_LABELS[device.kind]}`}</span>
          {device.color && (
            <button
              type="button"
              onClick={() => updateDevice({ color: undefined })}
              className="font-semibold underline underline-offset-2 text-ink-soft"
            >
              Reset to default ({DEVICE_KIND_COLORS[device.kind]})
            </button>
          )}
        </div>
      </fieldset>
      <DraftField
        label="Notes"
        value={device.notes ?? ''}
        multiline
        placeholder="Optional device notes"
        onCommit={(next) => updateDevice({ notes: next.trim() || undefined })}
      />

      <div className="pt-1 border-t border-line space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-ink">
            Ports <span className="text-ink-muted font-normal tabular-nums">({device.ports.length})</span>
          </h4>
          <button
            type="button"
            onClick={addPort}
            aria-label={`Add port to ${device.label}`}
            className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-line text-[11px] font-semibold text-ink-soft hover:bg-surface-hover"
          >
            <Plus className="w-3.5 h-3.5" />
            Add port
          </button>
        </div>

        {device.ports.length === 0 && (
          <p className="text-[11px] text-ink-muted leading-relaxed">
            This device has no ports yet. Add one to wire it to another device.
          </p>
        )}

        {device.ports.map((port) => (
          <div key={port.id} className="rounded-lg border border-line bg-surface-sunken/60 p-2 space-y-1.5">
            <div className="flex items-end gap-1.5">
              <DraftField
                label="Port name"
                value={port.name}
                ariaLabel={`Port name ${port.name}`}
                className="flex-1"
                onCommit={(next) => {
                  const name = next.trim();
                  if (!name) return false;
                  return updatePort(port.id, { name });
                }}
              />
              <button
                type="button"
                onClick={() => void deletePort(port)}
                aria-label={`Delete port ${port.name} on ${device.label}`}
                title="Delete port"
                className="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-md border border-line text-ink-muted hover:text-red-600 hover:border-red-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <SelectField
                label="Connector"
                ariaLabel={`Connector for ${port.name}`}
                value={port.connectorType}
                onChange={(next) => updatePort(port.id, { connectorType: next as ConnectorType })}
              >
                {CONNECTOR_ORDER.map((connector) => (
                  <option key={connector} value={connector}>
                    {CONNECTOR_LABELS[connector]}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Signal"
                ariaLabel={`Signal for ${port.name}`}
                value={port.signalType}
                onChange={(next) => updatePort(port.id, { signalType: next as SignalType })}
              >
                {SIGNAL_TYPE_ORDER.map((signal) => (
                  <option key={signal} value={signal}>
                    {SIGNAL_TYPE_META[signal].label}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Direction"
                ariaLabel={`Direction for ${port.name}`}
                value={port.direction}
                onChange={(next) => updatePort(port.id, { direction: next as ConnectionPortDirection })}
              >
                {CONNECTION_PORT_DIRECTIONS.map((direction) => (
                  <option key={direction} value={direction}>
                    {PORT_DIRECTION_LABELS[direction]}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Side"
                ariaLabel={`Side for ${port.name}`}
                value={port.side}
                onChange={(next) => updatePort(port.id, { side: next as ConnectionPortSide })}
              >
                {CONNECTION_PORT_SIDES.map((side) => (
                  <option key={side} value={side}>
                    {PORT_SIDE_LABELS[side]}
                  </option>
                ))}
              </SelectField>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
