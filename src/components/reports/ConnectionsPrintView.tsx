/**
 * Print-friendly technical connections report: every diagram as a vector
 * signal-flow sheet followed by its derived patch list and disclaimer.
 *
 * Mirrors the PowerPrintView pattern: render inside `.connections-print-host`
 * (off-screen on screen, the only visible document in print media). All text
 * is plain ASCII so pdf-lib standard fonts and paper print the same thing.
 */
import React from 'react';
import { ProjectImage } from '../common/ProjectImage';
import type { Project } from '../../types';
import {
  buildConnectionPatchRows,
  deviceColor,
  deviceColorLegend,
  withAlpha,
  CONNECTIONS_DISCLAIMER,
  diagramBounds,
  effectiveCableSignal,
  formatMeters,
  lastSegmentDirection,
  patchRowNotes,
  polylineMidpoint,
  portAnchor,
  routeDiagramCables,
  routePathData,
  signalColor,
  SIGNAL_TYPE_META,
  SIGNAL_TYPE_ORDER,
  type ConnectionDiagram,
  type DiagramPoint,
} from '../../domain/connections';
import { CONNECTOR_LABELS } from '../../domain/connections';
import type { ConnectorType } from '../../domain/cable';

export interface ConnectionsPrintModel {
  productionTitle: string;
  company?: string;
  logo?: string;
  diagrams: ConnectionDiagram[];
}

export interface ConnectionsPrintViewProps extends ConnectionsPrintModel {
  /** Set when printing inside the Export Studio paper area. */
  embedded?: boolean;
  /** Which pages to print; both by default. */
  include?: { diagrams: boolean; patchLists: boolean };
}

const arrowPoints = (points: ReadonlyArray<DiagramPoint>, size = 10, spread = 5): string | null => {
  const tip = points[points.length - 1];
  const direction = lastSegmentDirection(points);
  if (!tip || !direction) return null;
  const backX = tip.x - direction.x * size;
  const backY = tip.y - direction.y * size;
  const perpX = -direction.y * spread;
  const perpY = direction.x * spread;
  return [
    `${tip.x},${tip.y}`,
    `${backX + perpX},${backY + perpY}`,
    `${backX - perpX},${backY - perpY}`,
  ].join(' ');
};

const endpointText = (
  endpoint: { deviceLabel: string; portName: string; connectorType: ConnectorType; resolved: boolean },
): string =>
  endpoint.resolved
    ? `${endpoint.deviceLabel} / ${endpoint.portName} (${CONNECTOR_LABELS[endpoint.connectorType] ?? endpoint.connectorType})`
    : `${endpoint.deviceLabel} / ${endpoint.portName} (missing)`;

const DiagramSheet: React.FC<{ diagram: ConnectionDiagram }> = ({ diagram }) => {
  if (diagram.devices.length === 0) {
    return <p className="cn-empty">No devices on this diagram.</p>;
  }
  const bounds = diagramBounds(diagram.devices, 60) ?? { x: 0, y: 0, width: 640, height: 320 };
  const routes = routeDiagramCables(diagram);
  const usedSignals = new Set<string>();
  for (const cable of diagram.cables) usedSignals.add(effectiveCableSignal(diagram, cable));
  const legendSignals = SIGNAL_TYPE_ORDER.filter((signal) => usedSignals.has(signal));
  const viewBox = `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`;

  return (
    <div className="cn-diagram">
      <svg
        viewBox={viewBox}
        width="100%"
        role="img"
        aria-label={`Signal flow diagram ${diagram.name}`}
        style={{ maxHeight: '140mm', display: 'block', background: '#ffffff', border: '1px solid #cbd5e1' }}
      >
        {diagram.cables.map((cable) => {
          const route = routes.get(cable.id);
          if (!route || route.points.length < 2) return null;
          const color = signalColor(effectiveCableSignal(diagram, cable));
          const arrow = arrowPoints(route.points);
          const label = cable.label?.trim();
          const midpoint = label ? polylineMidpoint(route.points) : null;
          return (
            <g key={cable.id}>
              <path
                d={routePathData(route.points)}
                fill="none"
                stroke={color}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={route.fallback ? '8 4' : undefined}
              />
              {arrow && <polygon points={arrow} fill={color} />}
              {label && midpoint && (
                <text
                  x={midpoint.x}
                  y={midpoint.y - 7}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={700}
                  fill="#0f172a"
                  stroke="#ffffff"
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {label}
                </text>
              )}
            </g>
          );
        })}

        {diagram.devices.map((device) => (
          <g key={device.id}>
            <rect
              x={device.x}
              y={device.y}
              width={device.width}
              height={device.height}
              rx={9}
              fill={withAlpha(deviceColor(device), 0.12)}
              stroke={deviceColor(device)}
              strokeWidth={2}
            />
            <rect x={device.x + 1} y={device.y + 1} width={device.width - 2} height={6} rx={3} fill={deviceColor(device)} />
            <text
              x={device.x + device.width / 2}
              y={device.y + device.height / 2 + (device.subtitle ? -2 : 4)}
              textAnchor="middle"
              fontSize={14}
              fontWeight={700}
              fill="#0f172a"
            >
              {device.label}
            </text>
            {device.subtitle && (
              <text
                x={device.x + device.width / 2}
                y={device.y + device.height / 2 + 13}
                textAnchor="middle"
                fontSize={10}
                fill="#475569"
              >
                {device.subtitle}
              </text>
            )}
            {device.ports.map((port) => {
              const anchor = portAnchor(device, port.id);
              if (!anchor) return null;
              return (
                <circle
                  key={port.id}
                  cx={anchor.x}
                  cy={anchor.y}
                  r={5}
                  fill={signalColor(port.signalType)}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              );
            })}
          </g>
        ))}
      </svg>
      <div className="cn-legend">
        {deviceColorLegend(diagram.devices).map((entry) => (
          <span key={entry.color}>
            <i style={{ background: entry.color, height: 8 }} />
            {entry.label}
          </span>
        ))}
      </div>
      {legendSignals.length > 0 && (
        <div className="cn-legend">
          {legendSignals.map((signal) => (
            <span key={signal}>
              <i style={{ background: signalColor(signal) }} />
              {SIGNAL_TYPE_META[signal].label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

const PatchTable: React.FC<{ diagram: ConnectionDiagram }> = ({ diagram }) => {
  const rows = buildConnectionPatchRows(diagram);
  if (rows.length === 0) return <p className="cn-empty">No cables on this diagram.</p>;
  return (
    <table className="cn-table">
      <thead>
        <tr>
          <th className="num">#</th>
          <th>Label</th>
          <th>From</th>
          <th>To</th>
          <th>Signal</th>
          <th>Profile</th>
          <th className="num">Length</th>
          <th>Notes / findings</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const findings = patchRowNotes(row);
          const notes = [row.notes?.trim(), ...findings].filter(Boolean).join(' | ');
          return (
            <tr key={row.cableId}>
              <td className="num">{row.index}</td>
              <td>{row.label}</td>
              <td>{endpointText(row.from)}</td>
              <td>{endpointText(row.to)}</td>
              <td>{SIGNAL_TYPE_META[row.signalType].label}</td>
              <td>{row.profileName ?? 'None'}</td>
              <td className="num">{row.lengthM === undefined ? 'unknown' : formatMeters(row.lengthM)}</td>
              <td>{notes || '-'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

export const ConnectionsPrintView: React.FC<ConnectionsPrintViewProps> = ({
  productionTitle,
  company,
  logo,
  diagrams,
  include,
}) => {
  const showDiagram = include?.diagrams !== false;
  const showPatch = include?.patchLists !== false;
  const generatedAt = new Intl.DateTimeFormat('en-CA').format(new Date());
  const totalDevices = diagrams.reduce((sum, diagram) => sum + diagram.devices.length, 0);
  const totalCables = diagrams.reduce((sum, diagram) => sum + diagram.cables.length, 0);

  return (
    <>
      <style>{`
        .connections-print-host {
          position: absolute;
          left: -10000px;
          top: 0;
          width: 190mm;
          background: #ffffff;
          color: #0f172a;
          font-family: Arial, Helvetica, sans-serif;
        }
        @media print {
          body #app-root { display: none !important; }
          .connections-print-host { position: static !important; left: 0 !important; width: auto !important; }
        }
        .cn-doc { padding: 6mm 4mm; color: #0f172a; background: #fff; font-size: 10.5px; line-height: 1.35; }
        .cn-doc * { box-sizing: border-box; }
        .cn-masthead { display: grid; grid-template-columns: 1fr auto; gap: 12px; align-items: stretch; border-bottom: 3px solid #0f172a; padding-bottom: 8px; }
        .cn-kicker { font-size: 9px; letter-spacing: 2.5px; text-transform: uppercase; color: #b45309; font-weight: 700; margin: 0 0 3px; }
        .cn-title { font-size: 24px; font-weight: 900; text-transform: uppercase; margin: 0; line-height: 1.05; letter-spacing: -0.3px; }
        .cn-company { font-size: 9px; color: #475569; margin: 4px 0 0; }
        .cn-meta { text-align: right; font-size: 9px; color: #64748b; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; }
        .cn-logo { max-width: 42mm; max-height: 16mm; object-fit: contain; margin-bottom: 4px; }
        .cn-meta-count { font-size: 20px; color: #0f172a; font-family: 'Courier New', monospace; }
        .cn-section { margin-top: 18px; }
        .cn-head { background: #0f172a; color: #fff; padding: 5px 8px; font-size: 11px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.8px; page-break-after: avoid; break-after: avoid; }
        .cn-head span { font-weight: 400; opacity: 0.8; }
        .cn-subhead { margin: 10px 0 4px; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #334155; }
        .cn-diagram { margin-top: 6px; page-break-inside: avoid; break-inside: avoid; }
        .cn-legend { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 8.5px; color: #475569; margin-top: 4px; }
        .cn-legend span { display: inline-flex; align-items: center; gap: 4px; }
        .cn-legend i { display: inline-block; width: 12px; height: 5px; border-radius: 2px; }
        .cn-table { width: 100%; border-collapse: collapse; font-size: 8.5px; margin-top: 4px; }
        .cn-table th, .cn-table td { border: 1px solid #cbd5e1; padding: 3px 5px; text-align: left; vertical-align: top; }
        .cn-table th { background: #f1f5f9; text-transform: uppercase; font-size: 7.5px; letter-spacing: 0.6px; color: #475569; }
        .cn-table td.num, .cn-table th.num { text-align: right; white-space: nowrap; font-family: 'Courier New', monospace; }
        .cn-table tr { page-break-inside: avoid; break-inside: avoid; }
        .cn-empty { font-size: 9px; color: #64748b; margin: 5px 0 0; font-style: italic; }
        .cn-note { font-size: 8.5px; color: #475569; margin: 4px 0 0; }
        .cn-footer { margin-top: 16px; border-top: 1px solid #94a3b8; padding-top: 5px; font-size: 8.5px; color: #475569; }
        .cn-footer p { margin: 0 0 2px; }
      `}</style>
      <div className="cn-doc">
        <header className="cn-masthead">
          <div>
            <p className="cn-kicker">{company ? `${company} - ` : ''}Technical connections</p>
            <h1 className="cn-title">{productionTitle}</h1>
            <p className="cn-company">
              {diagrams.length} diagram{diagrams.length === 1 ? '' : 's'} - {totalDevices} device
              {totalDevices === 1 ? '' : 's'} - {totalCables} cable{totalCables === 1 ? '' : 's'} - generated {generatedAt}
            </p>
          </div>
          <div className="cn-meta">
            {logo && <ProjectImage imageRef={logo} alt="Production logo" className="cn-logo" />}
            <div>Connections</div>
            <div className="cn-meta-count">{totalCables}</div>
            <div>cables documented</div>
          </div>
        </header>

        {diagrams.length === 0 && (
          <p className="cn-empty">
            No connection diagrams yet. Add one in the Technical Connections workspace to print a signal-flow sheet.
          </p>
        )}

        {diagrams.map((diagram) => (
          <section key={diagram.id} className="cn-section">
            <div className="cn-head">
              {diagram.name}{' '}
              <span>
                - {diagram.devices.length} device{diagram.devices.length === 1 ? '' : 's'} / {diagram.cables.length} cable
                {diagram.cables.length === 1 ? '' : 's'}
              </span>
            </div>
            {diagram.description?.trim() && <p className="cn-note">{diagram.description}</p>}
            {showDiagram && <DiagramSheet diagram={diagram} />}
            {showPatch && <div className="cn-subhead">Patch list</div>}
            {showPatch && <PatchTable diagram={diagram} />}
          </section>
        ))}

        <footer className="cn-footer">
          <p>{CONNECTIONS_DISCLAIMER}</p>
          <p>
            Generated {generatedAt} - {productionTitle}
          </p>
        </footer>
      </div>
    </>
  );
};

/** Map a project (optionally only selected diagrams) to the print model. */
export const buildConnectionsPrintModel = (
  project: Project,
  options: { diagramIds?: readonly string[] } = {},
): ConnectionsPrintModel => {
  const all = project.connectionDiagrams ?? [];
  const diagrams = options.diagramIds?.length
    ? all.filter((diagram) => options.diagramIds!.includes(diagram.id))
    : all;
  return {
    productionTitle: project.title?.trim() || 'Untitled production',
    ...(project.productionCompany ? { company: project.productionCompany } : {}),
    ...(project.logo ? { logo: project.logo } : {}),
    diagrams,
  };
};
