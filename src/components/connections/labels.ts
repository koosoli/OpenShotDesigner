/**
 * Display-layer localisation for connection catalogue names and patch-list
 * findings. Domain constants (device-kind / connector / signal labels, cable
 * profile names, warning templates) stay English in the domain — they are
 * also export content — so components map them through `t()` here instead of
 * rendering the raw strings. English `t()` values reproduce the domain
 * wording verbatim.
 */
import type { I18nKey, I18nParams } from '../../i18n/dictionary';
import {
  DEVICE_KIND_LABELS,
  SIGNAL_TYPE_META,
  type ConnectionDeviceKind,
  type ConnectionPortDirection,
  type ConnectionPortSide,
} from '../../domain/connections';
import type { ConnectorType, SignalType } from '../../domain/cable';

export type Translate = (key: I18nKey, params?: I18nParams) => string;

const tr = (t: Translate, key: string, params?: I18nParams): string =>
  t(key as I18nKey, params);

export const deviceKindLabel = (t: Translate, kind: ConnectionDeviceKind): string =>
  tr(t, `opsTech.conn.deviceKind.${kind}`);

export const defaultDeviceLabel = (
  t: Translate,
  kind: ConnectionDeviceKind,
  count: number,
): string => tr(t, `opsTech.conn.defaultDeviceLabel.${kind}`, { count });

export const directionLabel = (t: Translate, direction: ConnectionPortDirection): string =>
  tr(t, `opsTech.conn.direction.${direction}`);

export const sideLabel = (t: Translate, side: ConnectionPortSide): string =>
  tr(t, `opsTech.conn.side.${side}`);

export const connectorLabel = (t: Translate, connector: ConnectorType): string =>
  tr(t, `opsTech.conn.connector.${connector}`);

export const signalLabel = (t: Translate, signal: SignalType): string =>
  tr(t, `opsTech.conn.signal.${signal}`);

/** Cable profile display name by stable profile id; unknown ids pass through. */
export const cableProfileName = (
  t: Translate,
  profile: { id: string; name: string },
): string => {
  const text = tr(t, `opsTech.conn.cableProfile.${profile.id}`) as string | undefined;
  return text && !text.startsWith('opsTech.') ? text : profile.name;
};

export const colourName = (t: Translate, name: string): string => {
  const text = tr(t, `opsTech.conn.colour.${name.toLowerCase()}`) as string | undefined;
  return text && !text.startsWith('opsTech.') ? text : name;
};

/**
 * Device-colour legend label: one/two kind labels joined with " / ", or
 * "Custom colour" (domain `deviceColorLegend`). Kind labels are matched
 * exactly against the domain wording; anything else passes through.
 */
export const legendLabel = (t: Translate, label: string): string => {
  if (label === 'Custom colour') return t('conn.customColour');
  const byEnglish = new Map(
    (Object.entries(DEVICE_KIND_LABELS) as Array<[ConnectionDeviceKind, string]>).map(
      ([kind, english]) => [english, kind],
    ),
  );
  return label
    .split(' / ')
    .map((part) => {
      const kind = byEnglish.get(part);
      return kind ? deviceKindLabel(t, kind) : part;
    })
    .join(' / ');
};

/**
 * Patch-list warning/advisory text (domain templates in
 * `domain/connections/patchList.ts` and `domain/cable/logic.ts`), rebuilt
 * from anchored patterns so user-entered names/ids pass through verbatim.
 * Unmatched text falls back to the original.
 */
export const patchFindingText = (t: Translate, text: string): string => {
  let m: RegExpMatchArray | null;
  if ((m = text.match(/^CABLE_DANGLING_ENDPOINT: (source|destination) device "(.+)" is missing from the diagram\.$/))) {
    return tr(t, 'opsTech.conn.findingDanglingDevice', {
      role: tr(t, m[1] === 'source' ? 'opsTech.conn.roleSource' : 'opsTech.conn.roleDestination'),
      id: m[2],
    });
  }
  if ((m = text.match(/^CABLE_DANGLING_ENDPOINT: (source|destination) port "(.+)" is missing on "(.+)"\.$/))) {
    return tr(t, 'opsTech.conn.findingDanglingPort', {
      role: tr(t, m[1] === 'source' ? 'opsTech.conn.roleSource' : 'opsTech.conn.roleDestination'),
      id: m[2],
      device: m[3],
    });
  }
  if ((m = text.match(/^CABLE_PROFILE_UNKNOWN: Cable profile "(.+)" is not in the cable catalogue\.$/))) {
    return tr(t, 'opsTech.conn.findingProfileUnknown', { id: m[1] });
  }
  if ((m = text.match(/^Connector mismatch: (\S+) → (\S+)\. An adapter is required\.$/))) {
    return tr(t, 'opsTech.conn.findingConnectorMismatch', {
      from: connectorLabel(t, m[1] as ConnectorType),
      to: connectorLabel(t, m[2] as ConnectorType),
    });
  }
  if ((m = text.match(/^Both ends are (input|output); expected output → input\.$/))) {
    return tr(t, 'opsTech.conn.findingDirectionMismatch', {
      direction: directionLabel(t, m[1] as ConnectionPortDirection),
    });
  }
  if ((m = text.match(/^(End [AB]) signal (\S+) is not supported by cable "(.+)" \((.+)\)\.$/))) {
    return tr(t, 'opsTech.conn.findingEndSignalUnsupported', {
      end: tr(t, m[1] === 'End A' ? 'opsTech.conn.endA' : 'opsTech.conn.endB'),
      signal: m[2],
      profile: m[3],
      supported: m[4],
    });
  }
  if ((m = text.match(/^CABLE_SIGNAL_NOT_SUPPORTED: Cable signal (\S+) is not supported by "(.+)" \((.+)\)\.$/))) {
    return tr(t, 'opsTech.conn.findingCableSignalUnsupported', {
      signal: m[1],
      profile: m[2],
      supported: m[3],
    });
  }
  if ((m = text.match(/^Long run: (.+) exceeds the (\S+) m planning advisory for (.+)\. Verify signal reach\.$/))) {
    const signal = (Object.values(SIGNAL_TYPE_META) as Array<{ id: SignalType; label: string }>).find(
      (meta) => meta.label === m![3],
    );
    return tr(t, 'opsTech.conn.findingLongRun', {
      length: m[1],
      threshold: m[2],
      signal: signal ? signalLabel(t, signal.id) : m[3],
    });
  }
  return text;
};
