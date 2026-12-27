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
import { cableProfileName, signalLabel } from './labels';
import { useLanguage } from '../../i18n/LanguageContext';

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
  const { t } = useLanguage();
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
    <section aria-label={t('conn.editCable', { label: row?.label ?? cable.id })} className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-ink truncate">{t('conn.cable')}</h4>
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
          aria-label={t('conn.deleteCable')}
          title={t('conn.deleteCable')}
          className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-red-200 dark:border-red-900 text-[11px] font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40"
        >
          <Trash2 className="w-3.5 h-3.5" />
          {t('common.delete')}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-[11px] text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      <DraftField
        label={t('conn.label')}
        value={cable.label ?? ''}
        placeholder={row?.label ?? t('conn.derivedFromEndpoints')}
        onCommit={(next) => updateCable({ label: next.trim() || undefined })}
      />

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <SelectField
            label={t('conn.fromDevice')}
            value={fromDevice?.id ?? ''}
            onChange={(next) => onDeviceChange('from', next)}
          >
            {!fromDevice && <option value="">{t('conn.missingDevice')}</option>}
            {diagram.devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.label}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={t('conn.fromPort')}
            value={fromPorts.some((port) => port.id === cable.from.portId) ? cable.from.portId : ''}
            onChange={(next) => setEndpoint('from', cable.from.deviceId, next)}
          >
            {!fromPorts.some((port) => port.id === cable.from.portId) && (
              <option value="">{t('conn.missingPort')}</option>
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
            label={t('conn.toDevice')}
            value={toDevice?.id ?? ''}
            onChange={(next) => onDeviceChange('to', next)}
          >
            {!toDevice && <option value="">{t('conn.missingDevice')}</option>}
            {diagram.devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.label}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={t('conn.toPort')}
            value={toPorts.some((port) => port.id === cable.to.portId) ? cable.to.portId : ''}
            onChange={(next) => setEndpoint('to', cable.to.deviceId, next)}
          >
            {!toPorts.some((port) => port.id === cable.to.portId) && (
              <option value="">{t('conn.missingPort')}</option>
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
        label={t('conn.signalCarried')}
        value={cable.signalType ?? ''}
        onChange={(next) => updateCable({ signalType: (next || undefined) as SignalType | undefined })}
      >
        <option value="">{t('conn.autoSignalFromSource', { signal: signalLabel(t, effective) })}</option>
        {SIGNAL_TYPE_ORDER.map((signal) => (
          <option key={signal} value={signal}>
            {signalLabel(t, signal)}
          </option>
        ))}
      </SelectField>
      <p className="flex items-center gap-1.5 text-[11px] text-ink-muted -mt-1">
        <span
          aria-hidden="true"
          className="inline-block w-3 h-1.5 rounded-sm"
          style={{ backgroundColor: signalColor(effective) }}
        />
        {t('conn.effectiveSignal', { signal: signalLabel(t, effective) })}
      </p>

      <SelectField
        label={t('conn.cableProfile')}
        value={cable.cableProfileId ?? ''}
        onChange={(next) => updateCable({ cableProfileId: next || undefined })}
      >
        <option value="">{t('conn.noProfileSelected')}</option>
        {DEFAULT_CABLE_PROFILES.map((profile) => (
          <option key={profile.id} value={profile.id}>
            {cableProfileName(t, profile)}
          </option>
        ))}
      </SelectField>

      <DraftField
        label={t('conn.lengthM')}
        type="number"
        min={0}
        step={0.5}
        value={cable.lengthM === undefined ? '' : String(cable.lengthM)}
        placeholder={t('conn.lengthUnknown')}
        onCommit={(raw) => {
          const parsed = parseLength(raw);
          if (parsed === null) return false;
          return updateCable({ lengthM: parsed });
        }}
      />
      <p className="text-[10px] text-ink-muted -mt-1">
        {t('conn.lengthHint')}
      </p>

      <DraftField
        label={t('conn.notes')}
        value={cable.notes ?? ''}
        multiline
        placeholder={t('conn.cableNotesPlaceholder')}
        onCommit={(next) => updateCable({ notes: next.trim() || undefined })}
      />

      {(findings.length > 0 || row?.dangling) && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-2 space-y-1">
          {row?.dangling && (
            <p className="text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              {t('conn.cableMissingRef')}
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
