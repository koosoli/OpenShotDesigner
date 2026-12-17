/**
 * Patch list CSV contract (pure, so it can be tested without a DOM).
 *
 * The download wrapper lives in `src/utils/connectionsCsv.ts`; this module
 * only builds the text. Unknown values (missing length, missing label) become
 * empty cells, never `0`.
 */
import { CONNECTOR_LABELS, SIGNAL_TYPE_META } from './catalog';
import type { ConnectionPatchRow } from './patchList';

const csvCell = (value: string | number | undefined): string => {
  const text = value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const CONNECTION_PATCH_CSV_HEADERS = [
  '#',
  'Label',
  'From device',
  'From port',
  'From connector',
  'From signal',
  'To device',
  'To port',
  'To connector',
  'To signal',
  'Signal',
  'Cable profile',
  'Length (m)',
  'Notes',
  'Advisory',
  'Warnings',
] as const;

export const connectionPatchCsv = (rows: readonly ConnectionPatchRow[]): string => {
  const lines: string[] = [CONNECTION_PATCH_CSV_HEADERS.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push([
      row.index,
      row.label,
      row.from.deviceLabel,
      row.from.portName,
      CONNECTOR_LABELS[row.from.connectorType],
      SIGNAL_TYPE_META[row.from.signalType].label,
      row.to.deviceLabel,
      row.to.portName,
      CONNECTOR_LABELS[row.to.connectorType],
      SIGNAL_TYPE_META[row.to.signalType].label,
      SIGNAL_TYPE_META[row.signalType].label,
      row.profileName ?? row.profileId ?? '',
      row.lengthM === undefined ? '' : String(row.lengthM),
      row.notes ?? '',
      row.advisory ?? '',
      row.warnings.join(' | '),
    ].map(csvCell).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
};
