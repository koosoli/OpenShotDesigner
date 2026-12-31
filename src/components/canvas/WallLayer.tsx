import React, { useMemo } from 'react';
import { resolveWallOpenings, solidWallSpans } from '../../domain/plan/wallOpenings';
import { planUnitsPerMm, resolveStraightWallJoins, wallLines, wallSpanCorners } from '../../domain/plan/straightWallJoins';
import { DoorElement, GridSettings, WallElement, WindowElement } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';

interface WallLayerProps {
  walls: WallElement[];
  gridSettings?: GridSettings;
  doors: DoorElement[];
  windows: WindowElement[];
  selectedIds: string[];
  snappedWallId?: string | null;
  showLightBeams: boolean;
  showDoorWindowLabels: boolean;
  onSelect: (id: string, e: React.PointerEvent) => void;
  onDoubleClick?: (id: string, e: React.MouseEvent) => void;
  categoryOpacity?: { architecture?: number };
  labelOpacity?: number;
  labelColor?: string | null;
}

const WallLayerImpl: React.FC<WallLayerProps> = ({
  walls,
  gridSettings,
  doors,
  windows,
  selectedIds,
  snappedWallId,
  showLightBeams,
  showDoorWindowLabels,
  onSelect,
  onDoubleClick,
  categoryOpacity,
  labelOpacity = 1,
  labelColor,
}) => {
  const { t } = useLanguage();
  const openingsByWall = useMemo(() => resolveWallOpenings(walls, [...doors, ...windows]), [walls, doors, windows]);

  const { lines, joins } = useMemo(() => {
    const wallAxes = wallLines(walls);
    return { lines: new Map(wallAxes.map((axis) => [axis.id, axis])), joins: resolveStraightWallJoins(wallAxes, planUnitsPerMm(gridSettings)) };
  }, [walls, gridSettings]);

  return (
    <g className="wall-layer" opacity={categoryOpacity?.architecture ?? 1.0}>
      {/* 1. Walls */}
      {walls.map((wall) => {
        const isSelected = selectedIds.includes(wall.id);
        const isSnapped = snappedWallId === wall.id;
        const x1 = wall.x;
        const y1 = wall.y;
        const x2 = wall.x2 ?? wall.x + 200;
        const y2 = wall.y2 ?? wall.y;
        const thickness = wall.thickness || 12;
        const axis = lines.get(wall.id);
        const openings = openingsByWall.get(wall.id) ?? [];

        return (
          <g
            key={wall.id}
            opacity={wall.opacity ?? 1}
            className="cursor-pointer"
            onPointerDown={(e) => onSelect(wall.id, e)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onDoubleClick?.(wall.id, e);
            }}
          >
            {/* Hit area */}
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="transparent"
              strokeWidth={thickness + 18}
              strokeLinecap="round"
            />
            {/* Snap hover glow */}
            {isSnapped && (
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#38bdf8"
                strokeWidth={thickness + 8}
                strokeLinecap="round"
                strokeOpacity={0.45}
                className="animate-pulse"
              />
            )}
            {solidWallSpans(openings).map(({ start, end }) => {
              const segment = {
                x1: x1 + (x2 - x1) * start,
                y1: y1 + (y2 - y1) * start,
                x2: x1 + (x2 - x1) * end,
                y2: y1 + (y2 - y1) * end,
              };
              return (
                <g key={start}>
                  {axis && <polygon
                    points={wallSpanCorners(axis, start, end, joins.get(wall.id)).map(({ x, y }) => `${x},${y}`).join(' ')}
                    fill={isSelected ? '#38bdf8' : isSnapped ? '#0284c7' : wall.wallColor || '#64748b'}
                  />}
                  <line
                    {...segment}
                    stroke={isSelected ? '#0284c7' : '#334155'}
                    strokeWidth={2}
                    strokeDasharray="4 4"
                  />
                </g>
              );
            })}
            {/* Selection endpoints */}
            {isSelected && (
              <>
                <circle cx={x1} cy={y1} r={6} fill="#38bdf8" stroke="#0f172a" strokeWidth={2} />
                <circle cx={x2} cy={y2} r={6} fill="#38bdf8" stroke="#0f172a" strokeWidth={2} />
              </>
            )}
          </g>
        );
      })}

      {/* 2. Windows */}
      {windows.map((win) => {
        const isSelected = selectedIds.includes(win.id);
        const w = win.width || 100;
        const d = win.depth || 12;

        return (
          <g
            key={win.id}
            transform={`translate(${win.x}, ${win.y}) rotate(${win.rotation})`}
            className="cursor-pointer"
            onPointerDown={(e) => onSelect(win.id, e)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onDoubleClick?.(win.id, e);
            }}
          >
            {/* Sunlight throw indicator */}
            {showLightBeams && win.beamVisible === true && (
              <path
                d={`M ${-w / 2} 0 L ${-w / 2 - 40} 80 L ${w / 2 + 40} 80 L ${w / 2} 0 Z`}
                fill="rgba(253, 224, 71, 0.08)"
                stroke="rgba(253, 224, 71, 0.25)"
                strokeWidth={1}
                strokeDasharray="3 3"
                className="pointer-events-none"
              />
            )}
            {/* Window frame */}
            <rect
              x={-w / 2}
              y={-d / 2}
              width={w}
              height={d}
              fill="#0f172a"
              stroke={isSelected ? '#38bdf8' : '#94a3b8'}
              strokeWidth={2}
              rx={2}
            />
            {/* Glass pane lines */}
            <line
              x1={-w / 2 + 4}
              y1={0}
              x2={w / 2 - 4}
              y2={0}
              stroke="#38bdf8"
              strokeWidth={2}
            />
            <line
              x1={0}
              y1={-d / 2}
              x2={0}
              y2={d / 2}
              stroke="#94a3b8"
              strokeWidth={1.5}
            />
            {win.windowStyle === 'sliding' && <path d={`M ${-w / 4} ${-d} h ${w / 2} M ${w / 4 - 8} ${-d - 5} l 8 5 l -8 5`} stroke="#38bdf8" strokeWidth={2} fill="none" />}
            {win.windowStyle === 'french' && [-w / 4, w / 4].map((x) => <line key={x} x1={x} y1={-d / 2} x2={x} y2={d / 2} stroke="#94a3b8" strokeWidth={1.5} />)}
            {win.windowStyle === 'bay' && <path d={`M ${-w / 2} ${d / 2} L ${-w / 4} ${d * 1.6} H ${w / 4} L ${w / 2} ${d / 2}`} fill="none" stroke="#38bdf8" strokeWidth={2.5} />}
            {win.windowStyle === 'awning' && <path d={`M ${-w / 2} ${-d / 2} L 0 ${-d * 1.8} L ${w / 2} ${-d / 2}`} fill="none" stroke="#38bdf8" strokeWidth={2.5} />}
            {win.windowStyle === 'fixed' && <path d={`M ${-w / 2 + 4} ${-d / 2 + 2} L ${w / 2 - 4} ${d / 2 - 2} M ${w / 2 - 4} ${-d / 2 + 2} L ${-w / 2 + 4} ${d / 2 - 2}`} stroke="#64748b" strokeWidth={1.5} />}
            {/* Label */}
            {showDoorWindowLabels && (
              <text
                x={0}
                y={-d / 2 - 6}
                fill={labelColor ?? '#94a3b8'}
                fontSize="10"
                textAnchor="middle"
                opacity={labelOpacity}
                className="select-none font-mono"
              >
                {t('canvasShot.windowLabel')}
              </text>
            )}
          </g>
        );
      })}

      {/* 3. Doors */}
      {doors.map((door) => {
        const isSelected = selectedIds.includes(door.id);
        const w = door.width || 60;
        const swing = Math.min(180, door.swingAngle || 90);
        const open = door.isOpen !== false;
        const rad = (swing * Math.PI) / 180;
        const leftHinge = door.swingDirection !== 'right'; // hinge at the left end
        const hingeX = leftHinge ? 0 : w;
        const otherX = w - hingeX; // far end of the leaf when closed

        // Open leaf endpoint (rotated about the hinge).
        const openX = hingeX + (otherX - hingeX) * Math.cos(rad);
        const openY = leftHinge ? (otherX - hingeX) * Math.sin(rad) : -(otherX - hingeX) * Math.sin(rad);

        return (
          <g
            key={door.id}
            transform={`translate(${door.x}, ${door.y}) rotate(${door.rotation})`}
            className="cursor-pointer"
            onPointerDown={(e) => onSelect(door.id, e)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onDoubleClick?.(door.id, e);
            }}
          >
            {/* Keep the doorway selectable across the opening. */}
            <line x1={0} y1={0} x2={w} y2={0} stroke="transparent" strokeWidth={14} />
            {/* Door frame jambs (left & right posts) */}
            <rect x={-5} y={-8} width={7} height={16} rx={1.5} fill="#d97706" stroke="#0f172a" strokeWidth={1.5} />
            <rect x={w - 2} y={-8} width={7} height={16} rx={1.5} fill="#d97706" stroke="#0f172a" strokeWidth={1.5} />

            <line
              x1={0}
              y1={0}
              x2={w}
              y2={0}
              stroke={isSelected ? '#38bdf8' : '#d97706'}
              strokeWidth={2}
              strokeOpacity={open ? 0.7 : 0}
            />
            {open && swing > 2 && (
              /* Pronounced Swing Arc */
              <path
                d={`M ${otherX} 0 A ${w} ${w} 0 0 ${leftHinge ? 1 : 0} ${openX} ${openY}`}
                fill="none"
                stroke={isSelected ? '#38bdf8' : '#f59e0b'}
                strokeWidth={2}
                strokeDasharray="4 3"
                strokeOpacity={0.85}
              />
            )}
            {/* Bold Door Leaf */}
            <line
              x1={hingeX}
              y1={0}
              x2={open ? openX : otherX}
              y2={open ? openY : 0}
              stroke={isSelected ? '#38bdf8' : '#fbbf24'}
              strokeWidth={5}
              strokeLinecap="round"
            />
            {/* Hinge Point */}
            <circle cx={hingeX} cy={0} r={4.5} fill="#d97706" stroke="#0f172a" strokeWidth={1.5} />
            {/* Handle / Knob indicator near door edge */}
            {open && (
              <circle
                cx={hingeX + (openX - hingeX) * 0.85}
                cy={openY * 0.85}
                r={3}
                fill="#0f172a"
                stroke="#ffffff"
                strokeWidth={1}
              />
            )}
            {door.doorStyle === 'double' && <line x1={w} y1={0} x2={w - (openX - hingeX)} y2={-openY} stroke="#fbbf24" strokeWidth={5} strokeLinecap="round" />}
            {door.doorStyle === 'sliding' && <g><rect x={0} y={-9} width={w * 0.62} height={7} fill="#fbbf24" stroke="#0f172a" /><path d={`M ${w * 0.66} -14 h ${w * 0.3} M ${w * 0.88} -19 l 8 5 l -8 5`} stroke="#38bdf8" strokeWidth={2} fill="none" /></g>}
            {door.doorStyle === 'folding' && <path d={`M0 0 L ${w / 4} ${-w / 4} L ${w / 2} 0 L ${w * 0.75} ${-w / 4} L ${w} 0`} fill="none" stroke="#fbbf24" strokeWidth={4} />}
            {door.doorStyle === 'revolving' && <g><circle cx={w / 2} cy={0} r={w / 2} fill="none" stroke="#fbbf24" strokeWidth={3} /><path d={`M ${w / 2} ${-w / 2} V ${w / 2} M0 0 H ${w}`} stroke="#fbbf24" strokeWidth={3} /></g>}
            {door.doorStyle === 'french' && [-0.25, 0.25].map((f) => <circle key={f} cx={w / 2 + w * f} cy={openY * 0.4} r={5} fill="none" stroke="#38bdf8" strokeWidth={2} />)}
            {showDoorWindowLabels && (
              <text
                x={w / 2}
                y={-10}
                fill={labelColor ?? '#f59e0b'}
                fontSize="10"
                fontWeight="bold"
                textAnchor="middle"
                opacity={labelOpacity}
                className="select-none font-mono drop-shadow-sm"
              >
                {t('canvasShot.doorLabel')}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
};

/**
 * Memoised because the canvas re-renders on every pointer move — hovering the
 * plan used to redraw every layer, glyph by glyph. The props are stable by
 * construction on the canvas side (element buckets come from one memoised
 * pass, callbacks are `useCallback`ed), so a shallow compare is enough and a
 * custom comparator would only hide a prop that is not stable yet.
 */
export const WallLayer = React.memo(WallLayerImpl);
WallLayerImpl.displayName = 'WallLayer';
