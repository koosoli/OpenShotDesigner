/**
 * Editing the selected cable: label, endpoints, signal override, cable
 * profile, explicit run length and notes, plus the compatibility findings that
 * the patch list would show for the same cable.
 */
import React, { useMemo, useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import {
  removeConnectionCableCommand,
  updateConnectionCableCommand,
} from '../../domain/commands';
import type { CommandResult } from '../../domain/commands/types';
import type { Project } from '../../types';
import { DEFAULT_CABLE_PROFILES, type SignalType } from '../../domain/cable';
import {
  buildConnectionPatchRows,
  effectiveCableSignal,
  findDevice,
  patchRowNotes,
  signalColor,
  SIGNAL_TYPE_META,
  SIGNAL_TYPE_ORDER,
  type ConnectionDiagram,
  type ConnectionDiagramCable,
} from '../../domain/connections';
import { DraftField, SelectField, errorMessage } from './fields';

interface CableEditorProps {
  diagram: ConnectionDiagram;
  cable: ConnectionDiagramCable;
  onDeleted: () => void;
}

const parseLength = (raw: string): number | undefined | null => {
  if (raw.trim() === '') return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
};

export const CableEditor: React.FC<CableEditorProps> = ({ diagram, cable, onDeleted }) => {
  const { runCommand } = useFloorPlan();
  const [error, setError] = useState<string | null>(null);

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

  const updateCable = (
    updates: Partial<
      Pick<ConnectionDiagramCable, 'label' | 'signalType' | 'cableProfileId' | 'lengthM' | 'notes' | 'from' | 'to'>
    >,
  ): boolean => run(updateConnectionCableCommand, { diagramId: diagram.id, cableId: cable.id, updates });

  const fromDevice = findDevice(diagram, cable.from.deviceId);
  const toDevice = findDevice(diagram, cable.to.deviceId);
  const fromPorts = fromDevice?.ports ?? [];
  const toPorts = toDevice?.ports ?? [];

  const row = useMemo(
    () => buildConnectionPatchRows(diagram).find((candidate) => candidate.cableId === cable.id),
    [diagram, cable.id],
  );
  const findings = row ? patchRowNotes(row) : [];
  const effective = effectiveCableSignal(diagram, cable);

  const setEndpoint = (end: 'from' | 'to', deviceId: string, portId: string) => {
    if (!portId) return;
    const endpoint = { deviceId, portId };
    updateCable(end === 'from' ? { from: endpoint } : { to: endpoint });
  };

  const onDeviceChange = (end: 'from' | 'to', deviceId: string) => {
    const device = findDevice(diagram, deviceId);
    const firstPort = device?.ports[0];
    if (!firstPort) return;
    setEndpoint(end, deviceId, firstPort.id);
  };

  return (
    <section aria-label={`Edit cable ${row?.label ?? cable.id}`} className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-ink truncate">Cable</h4>
        <button
          type="button"
          onClick={() => {
            try {
              runCommand(removeConnectionCableCommand, { diagramId: diagram.id, cableId: cable.id });
              setError(null);
              onDeleted();
            } catch (caught) {
              setError(errorMessage(caught));
            }
          }}
          aria-label="Delete cable"
          title="Delete cable"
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
        value={cable.label ?? ''}
        placeholder={row?.label ?? 'Derived from endpoints'}
        onCommit={(next) => updateCable({ label: next.trim() || undefined })}
      />

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <SelectField
            label="From device"
            value={fromDevice?.id ?? ''}
            onChange={(next) => onDeviceChange('from', next)}
          >
            {!fromDevice && <option value="">(missing device)</option>}
            {diagram.devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.label}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="From port"
            value={fromPorts.some((port) => port.id === cable.from.portId) ? cable.from.portId : ''}
            onChange={(next) => setEndpoint('from', cable.from.deviceId, next)}
          >
            {!fromPorts.some((port) => port.id === cable.from.portId) && (
              <option value="">(missing port)</option>
            )}
            {fromPorts.map((port) => (
              <option key={port.id} value={port.id}>
                {port.name} - {SIGNAL_TYPE_META[port.signalType].short}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="space-y-1.5">
          <SelectField
            label="To device"
            value={toDevice?.id ?? ''}
            onChange={(next) => onDeviceChange('to', next)}
          >
            {!toDevice && <option value="">(missing device)</option>}
            {diagram.devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.label}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="To port"
            value={toPorts.some((port) => port.id === cable.to.portId) ? cable.to.portId : ''}
            onChange={(next) => setEndpoint('to', cable.to.deviceId, next)}
          >
            {!toPorts.some((port) => port.id === cable.to.portId) && (
              <option value="">(missing port)</option>
            )}
            {toPorts.map((port) => (
              <option key={port.id} value={port.id}>
                {port.name} - {SIGNAL_TYPE_META[port.signalType].short}
              </option>
            ))}
          </SelectField>
        </div>
      </div>

      <SelectField
        label="Signal carried"
        value={cable.signalType ?? ''}
        onChange={(next) => updateCable({ signalType: (next || undefined) as SignalType | undefined })}
      >
        <option value="">Auto: {SIGNAL_TYPE_META[effective].label} (from source port)</option>
        {SIGNAL_TYPE_ORDER.map((signal) => (
          <option key={signal} value={signal}>
            {SIGNAL_TYPE_META[signal].label}
          </option>
        ))}
      </SelectField>
      <p className="flex items-center gap-1.5 text-[11px] text-ink-muted -mt-1">
        <span
          aria-hidden="true"
          className="inline-block w-3 h-1.5 rounded-sm"
          style={{ backgroundColor: signalColor(effective) }}
        />
        Effective signal: {SIGNAL_TYPE_META[effective].label}
      </p>

      <SelectField
        label="Cable profile"
        value={cable.cableProfileId ?? ''}
        onChange={(next) => updateCable({ cableProfileId: next || undefined })}
      >
        <option value="">No profile selected</option>
        {DEFAULT_CABLE_PROFILES.map((profile) => (
          <option key={profile.id} value={profile.id}>
            {profile.name}
          </option>
        ))}
      </SelectField>

      <DraftField
        label="Length (m)"
        type="number"
        min={0}
        step={0.5}
        value={cable.lengthM === undefined ? '' : String(cable.lengthM)}
        placeholder="Unknown - leave blank"
        onCommit={(raw) => {
          const parsed = parseLength(raw);
          if (parsed === null) return false;
          return updateCable({ lengthM: parsed });
        }}
      />
      <p className="text-[10px] text-ink-muted -mt-1">
        Only explicit measured runs are stored; never inferred from the diagram.
      </p>

      <DraftField
        label="Notes"
        value={cable.notes ?? ''}
        multiline
        placeholder="Optional cable notes"
        onCommit={(next) => updateCable({ notes: next.trim() || undefined })}
      />

      {(findings.length > 0 || row?.dangling) && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-2 space-y-1">
          {row?.dangling && (
            <p className="text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              This cable references a missing device or port.
            </p>
          )}
          {findings.map((finding) => (
            <p key={finding} className="text-[11px] leading-snug text-amber-800 dark:text-amber-200 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{finding}</span>
            </p>
          ))}
        </div>
      )}
    </section>
  );
};
