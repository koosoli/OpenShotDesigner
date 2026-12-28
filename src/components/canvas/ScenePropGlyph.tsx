import React from 'react';
import { PROP_GLYPH_FAMILY } from '../../constants/presets';
import type { PropElement } from '../../types';

/**
 * Top-down glyphs for indoor/outdoor scene props (scene floor plan).
 * Simple plan symbols: footprint + one readable detail. The inspector
 * variant changes pattern/detail so type choices read on the canvas.
 */
export const ScenePropGlyph: React.FC<{ prop: PropElement; w: number; h: number; color: string }> = ({ prop, w, h, color }) => {
  const family = PROP_GLYPH_FAMILY[prop.propType];
  if (!family) return null;
  const v = prop.variant ?? '';
  const ink = '#1e293b';
  const light = 'rgba(255,255,255,0.55)';
  const base = <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={color} stroke={ink} strokeWidth={2} rx={Math.min(8, w / 8)} />;
  const variantMark = v ? (
    <g opacity={0.85}>
      <rect x={-w / 2} y={h / 2 - Math.max(5, h * 0.09)} width={w} height={Math.max(5, h * 0.09)} fill={ink} opacity={0.35} />
      {v.length % 2 === 0 && <line x1={-w / 2} y1={-h / 2} x2={w / 2} y2={h / 2} stroke={light} strokeWidth={2} />}
      {v.length % 3 === 0 && <circle cx={0} cy={0} r={Math.min(w, h) * 0.18} fill="none" stroke={light} strokeWidth={2} />}
    </g>
  ) : null;

  let body: React.ReactNode = base;
  switch (family) {
    case 'vehicle':
      body = (<g>{base}
        <rect x={-w / 2 + 6} y={-h * 0.28} width={w - 12} height={h * 0.34} fill={ink} opacity={0.55} rx={6} />
        <rect x={-w / 2 + 6} y={h * 0.18} width={w - 12} height={h * 0.16} fill={light} rx={4} />
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy], i) => (
          <rect key={i} x={sx * w / 2 - (sx > 0 ? 4 : 8)} y={sy * h * 0.32 - 12} width={12} height={24} fill={ink} rx={3} />
        ))}
        {prop.propType === 'ambulance' && <path d={`M-4 -14 h8 v10 h10 v8 h-10 v10 h-8 v-10 h-10 v-8 h10 Z`} fill="#dc2626" />}
        {prop.propType === 'bus' && [0.05, 0.3].map((f) => <line key={f} x1={-w / 2 + 5} y1={h * f} x2={w / 2 - 5} y2={h * f} stroke={ink} strokeWidth={2} opacity={0.5} />)}
      </g>); break;
    case 'motorcycle': case 'bicycle':
      body = (<g><line x1={0} y1={-h / 2} x2={0} y2={h / 2} stroke={color} strokeWidth={7} strokeLinecap="round" />
        <circle cx={0} cy={-h / 2 + 8} r={9} fill="none" stroke={ink} strokeWidth={3} />
        <circle cx={0} cy={h / 2 - 8} r={9} fill="none" stroke={ink} strokeWidth={3} />
        <rect x={-w / 2} y={-8} width={w} height={16} fill={color} stroke={ink} strokeWidth={1.5} rx={6} /></g>); break;
    case 'building':
      body = (<g>{base}
        {Array.from({ length: Math.max(2, Math.floor(w / 55)) }).map((_, i) =>
          Array.from({ length: Math.max(2, Math.floor(h / 55)) }).map((_, j) => (
            <rect key={`${i}-${j}`} x={-w / 2 + 14 + i * 55} y={-h / 2 + 14 + j * 55} width={30} height={30} fill={light} stroke={ink} strokeWidth={1} opacity={0.8} />
          )))}
        <rect x={-22} y={h / 2 - 16} width={44} height={16} fill={ink} /></g>); break;
    case 'house':
      body = (<g>{base}<path d={`M ${-w / 2} 0 L 0 ${-h / 2} L ${w / 2} 0 L 0 ${h / 2} Z`} fill="none" stroke={ink} strokeWidth={3} />
        <rect x={-16} y={-16} width={32} height={32} fill={light} stroke={ink} strokeWidth={1.5} /></g>); break;
    case 'tent':
      body = (<g><path d={`M ${-w / 2} ${h / 2} L 0 ${-h / 2} L ${w / 2} ${h / 2} Z`} fill={color} stroke={ink} strokeWidth={2} />
        <path d={`M ${-w * 0.18} ${h / 2} L 0 ${-h * 0.05} L ${w * 0.18} ${h / 2} Z`} fill={ink} opacity={0.6} /></g>); break;
    case 'tree': case 'palm': case 'pine': case 'bush':
      body = (<g><circle cx={0} cy={0} r={Math.min(w, h) / 2} fill={color} stroke={ink} strokeWidth={2} />
        {family === 'palm' && Array.from({ length: 6 }).map((_, i) => { const a = i * Math.PI / 3; return <line key={i} x1={0} y1={0} x2={Math.cos(a) * w / 2} y2={Math.sin(a) * h / 2} stroke={ink} strokeWidth={3} />; })}
        {family === 'pine' && <path d={`M0 ${-h / 2} L ${w / 3} ${h / 3} L ${-w / 3} ${h / 3} Z`} fill={ink} opacity={0.35} />}
        <circle cx={0} cy={0} r={7} fill="#92400e" stroke={ink} /></g>); break;
    case 'water': case 'beach': case 'island':
      body = (<g>{base}{[-0.25, 0, 0.25].map((f) => (
        <path key={f} d={`M ${-w / 2 + 8} ${h * f} q ${w / 8} ${-12} ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0`} fill="none" stroke={light} strokeWidth={3} />
      ))}</g>); break;
    case 'crosswalk':
      body = (<g><rect x={-w / 2} y={-h / 2} width={w} height={h} fill="#334155" />
        {Array.from({ length: 6 }).map((_, i) => <rect key={i} x={-w / 2 + 10 + i * (w / 6)} y={-h / 2 + 8} width={w / 12} height={h - 16} fill="#f8fafc" />)}</g>); break;
    case 'intersection':
      body = (<g><rect x={-w / 2} y={-h / 6} width={w} height={h / 3} fill="#475569" /><rect x={-w / 6} y={-h / 2} width={w / 3} height={h} fill="#475569" />
        <line x1={-w / 2} y1={0} x2={w / 2} y2={0} stroke="#facc15" strokeWidth={3} strokeDasharray="16 12" />
        <line x1={0} y1={-h / 2} x2={0} y2={h / 2} stroke="#facc15" strokeWidth={3} strokeDasharray="16 12" /></g>); break;
    case 'bridge': case 'overpass': case 'dock': case 'platform': case 'railway':
      body = (<g>{base}
        <line x1={-w / 2} y1={-h / 4} x2={w / 2} y2={-h / 4} stroke={ink} strokeWidth={3} />
        <line x1={-w / 2} y1={h / 4} x2={w / 2} y2={h / 4} stroke={ink} strokeWidth={3} />
        {Array.from({ length: Math.max(3, Math.floor(w / 45)) }).map((_, i) => <line key={i} x1={-w / 2 + i * 45} y1={-h / 3} x2={-w / 2 + i * 45} y2={h / 3} stroke={ink} strokeWidth={2} opacity={0.6} />)}
        {family === 'bridge' && v === 'arch' && <path d={`M ${-w / 2} ${h / 3} Q 0 ${-h / 2} ${w / 2} ${h / 3}`} fill="none" stroke={ink} strokeWidth={4} />}
      </g>); break;
    case 'train':
      body = (<g>{base}{[0.32, 0.1, -0.12, -0.34].map((f) => <rect key={f} x={-w / 2 + 8} y={h * f - 14} width={w - 16} height={28} fill={light} stroke={ink} />)}</g>); break;
    case 'boat':
      body = (<g><path d={`M0 ${-h / 2} L ${w / 2} ${h * 0.25} L ${w * 0.3} ${h / 2} L ${-w * 0.3} ${h / 2} L ${-w / 2} ${h * 0.25} Z`} fill={color} stroke={ink} strokeWidth={2} />
        <rect x={-w * 0.22} y={-h * 0.1} width={w * 0.44} height={h * 0.3} fill={light} stroke={ink} /></g>); break;
    case 'fountain': case 'pool': case 'court': case 'field': case 'plaza': case 'lawn': case 'parkinglot':
      body = (<g>{base}<ellipse cx={0} cy={0} rx={w * 0.32} ry={h * 0.32} fill="none" stroke={light} strokeWidth={3} />
        <line x1={0} y1={-h / 2} x2={0} y2={h / 2} stroke={light} strokeWidth={2} opacity={0.7} /></g>); break;
    case 'parking':
      body = (<g><rect x={-w / 2} y={-h / 2} width={w} height={h} fill="none" stroke="#f8fafc" strokeWidth={4} />
        <text x={0} y={12} textAnchor="middle" fontSize={34} fontWeight="bold" fill="#f8fafc">P</text></g>); break;
    case 'lamp':
      body = (<g><circle cx={0} cy={0} r={Math.min(w, h) / 2.4} fill="#fef08a" stroke={ink} strokeWidth={2} />
        {Array.from({ length: 8 }).map((_, i) => { const a = i * Math.PI / 4; const r = Math.min(w, h) / 2; return <line key={i} x1={Math.cos(a) * r * 0.62} y1={Math.sin(a) * r * 0.62} x2={Math.cos(a) * r} y2={Math.sin(a) * r} stroke="#f59e0b" strokeWidth={3} />; })}</g>); break;
    case 'traffic':
      body = (<g><rect x={-13} y={-h / 2} width={26} height={h} fill={ink} rx={6} />
        <circle cx={0} cy={-h * 0.28} r={8} fill="#ef4444" /><circle cx={0} cy={0} r={8} fill="#facc15" /><circle cx={0} cy={h * 0.28} r={8} fill="#22c55e" /></g>); break;
    case 'bed':
      body = (<g>{base}<rect x={-w / 2 + 6} y={-h / 2 + 6} width={w - 12} height={h * 0.2} fill="#f8fafc" stroke={ink} />
        <line x1={-w / 2} y1={-h * 0.12} x2={w / 2} y2={-h * 0.12} stroke={ink} strokeWidth={2} /></g>); break;
    case 'sofa': case 'chair':
      body = (<g>{base}<rect x={-w / 2 + 4} y={-h / 2 + 4} width={w - 8} height={Math.max(10, h * 0.22)} fill={ink} opacity={0.55} rx={4} />
        <line x1={0} y1={-h * 0.2} x2={0} y2={h / 2 - 4} stroke={ink} strokeWidth={2} /></g>); break;
    case 'table': case 'counter': case 'stall': case 'cabinet': case 'rack': case 'appliance': case 'box':
      body = (<g>{base}<rect x={-w / 2 + 8} y={-h / 2 + 8} width={w - 16} height={h - 16} fill="none" stroke={light} strokeWidth={2} />
        <line x1={-w / 2 + 8} y1={0} x2={w / 2 - 8} y2={0} stroke={ink} strokeWidth={1.5} opacity={0.6} /></g>); break;
    case 'bath': case 'shower': case 'sanitary': case 'tank':
      body = (<g>{base}<ellipse cx={0} cy={0} rx={w * 0.36} ry={h * 0.34} fill={light} stroke={ink} strokeWidth={2} /></g>); break;
    case 'stairs': case 'escalator': case 'ramp':
      body = (<g>{base}{Array.from({ length: 7 }).map((_, i) => <line key={i} x1={-w / 2} y1={-h / 2 + (i + 1) * h / 8} x2={w / 2} y2={-h / 2 + (i + 1) * h / 8} stroke={ink} strokeWidth={2} opacity={0.7} />)}
        <path d={`M0 ${h * 0.35} L0 ${-h * 0.35} M-9 ${-h * 0.22} L0 ${-h * 0.38} L9 ${-h * 0.22}`} stroke={ink} strokeWidth={3} fill="none" /></g>); break;
    case 'elevator':
      body = (<g>{base}<line x1={0} y1={-h / 2} x2={0} y2={h / 2} stroke={ink} strokeWidth={3} />
        <path d="M-26 0 L-8 -14 L-8 14 Z M26 0 L8 -14 L8 14 Z" fill={ink} /></g>); break;
    case 'piano':
      body = (<g><path d={`M ${-w / 2} ${-h / 2} H ${w / 2} V ${h * 0.1} Q ${w / 2} ${h / 2} 0 ${h / 2} Q ${-w / 2} ${h * 0.4} ${-w / 2} 0 Z`} fill={color} stroke={ink} strokeWidth={2} />
        <rect x={-w / 2} y={-h / 2} width={w} height={16} fill="#f8fafc" stroke={ink} /></g>); break;
    case 'hill': case 'cliff': case 'rock': case 'cave': case 'tunnel':
      body = (<g><ellipse cx={0} cy={0} rx={w / 2} ry={h / 2} fill={color} stroke={ink} strokeWidth={2} />
        <ellipse cx={0} cy={0} rx={w * 0.32} ry={h * 0.32} fill="none" stroke={ink} strokeWidth={2} opacity={0.6} />
        <ellipse cx={0} cy={0} rx={w * 0.16} ry={h * 0.16} fill="none" stroke={ink} strokeWidth={2} opacity={0.6} /></g>); break;
    case 'fence': case 'gate': case 'hedge': case 'rail': case 'divider': case 'curtain': case 'mirror': case 'board': case 'picture': case 'shopfront': case 'billboard':
      body = (<g>{base}{Array.from({ length: Math.max(3, Math.floor(w / 28)) }).map((_, i) => <line key={i} x1={-w / 2 + i * 28} y1={-h / 2} x2={-w / 2 + i * 28} y2={h / 2} stroke={ink} strokeWidth={2} opacity={0.65} />)}</g>); break;
    case 'rug': case 'flower':
      body = (<g>{base}<rect x={-w / 2 + 12} y={-h / 2 + 12} width={w - 24} height={h - 24} fill="none" stroke={light} strokeWidth={3} strokeDasharray="8 6" /></g>); break;
    case 'container': case 'scaffold': case 'crane':
      body = (<g>{base}{Array.from({ length: Math.max(3, Math.floor(h / 34)) }).map((_, i) => <line key={i} x1={-w / 2} y1={-h / 2 + i * 34} x2={w / 2} y2={-h / 2 + i * 34} stroke={ink} strokeWidth={2} opacity={0.6} />)}</g>); break;
    case 'fire':
      body = (<g><circle cx={0} cy={0} r={Math.min(w, h) / 2} fill="#78716c" stroke={ink} strokeWidth={2} />
        <path d="M0 -26 C 16 -6 14 12 0 24 C -14 12 -16 -6 0 -26" fill="#f97316" stroke="#dc2626" strokeWidth={2} /></g>); break;
    case 'fan': case 'windmill':
      body = (<g>{Array.from({ length: 4 }).map((_, i) => { const a = i * Math.PI / 2 + 0.4; return <ellipse key={i} cx={Math.cos(a) * w * 0.26} cy={Math.sin(a) * h * 0.26} rx={w * 0.24} ry={h * 0.1} fill={color} stroke={ink} transform={`rotate(${a * 180 / Math.PI} ${Math.cos(a) * w * 0.26} ${Math.sin(a) * h * 0.26})`} />; })}
        <circle cx={0} cy={0} r={9} fill={ink} /></g>); break;
    default:
      body = (<g>{base}<circle cx={0} cy={0} r={Math.min(w, h) * 0.22} fill={light} stroke={ink} strokeWidth={2} /></g>);
  }
  return <g>{body}{variantMark}</g>;
};
