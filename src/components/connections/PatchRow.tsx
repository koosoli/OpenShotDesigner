/**
 * One editable row of the derived patch list. The row owns the selects for
 * endpoints/signal/profile and draft text inputs for label/length/notes, but
 * every accepted edit is handed to the panel, which runs the domain command.
 */
import React from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { DEFAULT_CABLE_PROFILES, type SignalType } from '../../domain/cable';
import {
  findDevice,
  signalColor,
  SIGNAL_TYPE_META,
  SIGNAL_TYPE_ORDER,
  type ConnectionDiagram,
  type ConnectionDiagramCable,
  type ConnectionPatchRow,
} from '../../domain/connections';
import { DraftField } from './fields';
import { cableProfileName, patchFindingText, signalLabel } from './labels';
import { useLanguage } from '../../i18n/LanguageContext';

export type ConnectionCableUpdates = Partial<
  Pick<ConnectionDiagramCable, 'label' | 'signalType' | 'cableProfileId' | 'lengthM' | 'notes' | 'from' | 'to'>
>;

interface PatchRowProps {
  diagram: ConnectionDiagram;
  row: ConnectionPatchRow;
  onUpdate: (updates: ConnectionCableUpdates) => boolean;
  onDelete: () => void;
}

const CELL = 'px-2 py-1.5 align-top border-t border-line';

const parseLength = (raw: string): number | undefined | null => {
  if (raw.trim() === '') return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
};

interface EndpointCellProps {
  caption: string;
  diagram: ConnectionDiagram;
  side: 'from' | 'to';
  row: ConnectionPatchRow;
  onUpdate: (updates: ConnectionCableUpdates) => boolean;
}

const EndpointCell: React.FC<EndpointCellProps> = ({ caption, diagram, side, row, onUpdate }) => {
  const { t } = useLanguage();
  const endpoint = side === 'from' ? row.from : row.to;
  const device = findDevice(diagram, endpoint.deviceId);
  const ports = device?.ports ?? [];
  const deviceValue = device?.id ?? '';
  const portValue = ports.some((port) => port.id === endpoint.portId) ? endpoint.portId : '';

  const changeDevice = (deviceId: string) => {
    const next = findDevice(diagram, deviceId);
    const firstPort = next?.ports[0];
    if (!firstPort) return;
    onUpdate(
      side === 'from'
        ? { from: { deviceId, portId: firstPort.id } }
        : { to: { deviceId, portId: firstPort.id } },
    );
  };

  const changePort = (portId: string) => {
    if (!deviceValue) return;
    onUpdate(
      side === 'from'
        ? { from: { deviceId: deviceValue, portId } }
        : { to: { deviceId: deviceValue, portId } },
    );
  };

  return (
    <td className={`${CELL} min-w-[150px]`}>
      <span className="sr-only">{caption}</span>
      <div className="space-y-1">
        <select
          value={deviceValue}
          aria-label={t('conn.endpointDevice', { caption, index: row.index })}
          onChange={(event) => changeDevice(event.target.value)}
          className="h-7 w-full min-w-[120px] rounded-md border border-line bg-surface px-1.5 text-[11px] text-ink"
        >
          {!deviceValue && <option value="">{t('conn.missingDevice')}</option>}
          {diagram.devices.map((candidate) => (
            <option key={candidate.id} value={candidate.id} disabled={candidate.ports.length === 0}>
              {candidate.label}
              {candidate.ports.length === 0 ? t('conn.noPortsSuffix') : ''}
            </option>
          ))}
        </select>
        <select
          value={portValue}
          disabled={!device}
          aria-label={t('conn.endpointPort', { caption, index: row.index })}
          onChange={(event) => changePort(event.target.value)}
          className="h-7 w-full min-w-[120px] rounded-md border border-line bg-surface px-1.5 text-[11px] text-ink disabled:opacity-50"
        >
          {!portValue && <option value="">{t('conn.missingPort')}</option>}
          {ports.map((port) => (
            <option key={port.id} value={port.id}>
              {port.name} - {SIGNAL_TYPE_META[port.signalType].short}
            </option>
          ))}
        </select>
      </div>
    </td>
  );
};

export const PatchRow: React.FC<PatchRowProps> = ({ diagram, row, onUpdate, onDelete }) => {
  const { t } = useLanguage();
  const findings = [
    ...(row.advisory ? [{ kind: 'advisory' as const, text: row.advisory }] : []),
    ...row.warnings.map((warning) => ({ kind: 'warning' as const, text: warning })),
  ];
  const knownProfile = row.profileId
    ? DEFAULT_CABLE_PROFILES.some((profile) => profile.id === row.profileId)
    : true;

  return (
    <tr data-cable-id={row.cableId} className="align-top">
      <td className={`${CELL} text-ink-muted tabular-nums w-8`}>{row.index}</td>
      <td className={`${CELL} min-w-[170px]`}>
        <DraftField
          label={t('conn.cableLabel', { index: row.index })}
          hideLabel
          value={row.explicitLabel ?? ''}
          placeholder={row.label}
          onCommit={(next) => onUpdate({ label: next.trim() || undefined })}
        />
      </td>
      <EndpointCell caption={t('conn.from')} diagram={diagram} side="from" row={row} onUpdate={onUpdate} />
      <EndpointCell caption={t('conn.to')} diagram={diagram} side="to" row={row} onUpdate={onUpdate} />
      <td className={`${CELL} min-w-[120px]`}>
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            title={t('conn.effectiveShort', { signal: signalLabel(t, row.signalType) })}
            className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: signalColor(row.signalType) }}
          />
          <select
            value={row.signalOverride ?? ''}
            aria-label={t('conn.signalForCable', { index: row.index })}
            title={t('conn.effectiveSignal', { signal: signalLabel(t, row.signalType) })}
            onChange={(event) =>
              onUpdate({ signalType: (event.target.value || undefined) as SignalType | undefined })
            }
            className="h-7 w-full min-w-[86px] rounded-md border border-line bg-surface px-1.5 text-[11px] text-ink"
          >
            <option value="">{t('conn.autoSignal', { signal: SIGNAL_TYPE_META[row.signalType].short })}</option>
            {SIGNAL_TYPE_ORDER.map((signal) => (
              <option key={signal} value={signal}>
                {SIGNAL_TYPE_META[signal].short}
              </option>
            ))}
          </select>
        </div>
      </td>
      <td className={`${CELL} min-w-[150px]`}>
        <select
          value={row.profileId ?? ''}
          aria-label={t('conn.cableProfileFor', { index: row.index })}
          onChange={(event) => onUpdate({ cableProfileId: event.target.value || undefined })}
          className="h-7 w-full min-w-[130px] rounded-md border border-line bg-surface px-1.5 text-[11px] text-ink"
        >
<option value="">{t('conn.noProfile')}</option>
          {!knownProfile && row.profileId && (
            <option value={row.profileId} disabled>
              {t('conn.unknownProfile', { id: row.profileId })}
            </option>
          )}
          {DEFAULT_CABLE_PROFILES.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {cableProfileName(t, profile)}
            </option>
          ))}
        </select>
      </td>
      <td className={`${CELL} w-24`}>
        <DraftField
          label={t('conn.lengthForCable', { index: row.index })}
          hideLabel
          type="number"
          min={0}
          step={0.5}
          value={row.lengthM === undefined ? '' : String(row.lengthM)}
          placeholder={t('conn.unknownLower')}
          onCommit={(raw) => {
            const parsed = parseLength(raw);
            if (parsed === null) return false;
            return onUpdate({ lengthM: parsed });
          }}
          className="w-20"
        />
      </td>
      <td className={`${CELL} min-w-[130px]`}>
        <DraftField
          label={t('conn.notesForCable', { index: row.index })}
          hideLabel
          value={row.notes ?? ''}
          placeholder={t('conn.notes')}
          onCommit={(next) => onUpdate({ notes: next.trim() || undefined })}
        />
      </td>
      <td className={`${CELL} min-w-[180px] max-w-[280px]`}>
        {row.dangling && (
          <p className="text-[11px] leading-snug text-red-700 dark:text-red-300 flex items-start gap-1">
            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{t('conn.missingRef')}</span>
          </p>
        )}
        {findings.map((finding) => (
          <p
            key={`${finding.kind}-${finding.text}`}
            className={`text-[11px] leading-snug flex items-start gap-1 ${
              finding.kind === 'advisory'
                ? 'text-sky-700 dark:text-sky-300'
                : 'text-amber-800 dark:text-amber-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{patchFindingText(t, finding.text)}</span>
          </p>
        ))}
        {!row.dangling && findings.length === 0 && (
          <span className="text-[11px] text-ink-subtle" title={t('conn.noWarningsTitle')}>
            -
          </span>
        )}
      </td>
      <td className={`${CELL} w-10`}>
        <button
          type="button"
          onClick={onDelete}
          aria-label={t('conn.deleteCableIndex', { index: row.index })}
          title={t('conn.deleteCable')}
          className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-line text-ink-muted hover:text-red-600 hover:border-red-300"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </td>
    </tr>
  );
};
