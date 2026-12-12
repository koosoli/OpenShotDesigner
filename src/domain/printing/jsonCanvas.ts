type Side = 'top' | 'right' | 'bottom' | 'left';
export interface CanvasCard {
  id: string; type: 'text' | 'file' | 'link' | 'group'; text: string;
  x: number; y: number; width: number; height: number; color?: string;
}
interface Connector {
  from: CanvasCard; to: CanvasCard; fromSide?: Side; toSide?: Side;
  fromArrow: boolean; toArrow: boolean; label: string; color?: string;
}
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const side = (v: unknown) => v === 'left' || v === 'right' || v === 'top' || v === 'bottom' ? v : undefined;
const color = (v: unknown) => typeof v === 'string' && /^(?:[1-6]|#[0-9a-f]{6})$/i.test(v) ? v : undefined;
const coordinate = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e8;

/** JSON Canvas 1.0 uses a downward Y axis and may have negative coordinates. */
export function parseCanvas(value: unknown) {
  if (!record(value) || !Array.isArray(value.nodes) || !value.nodes.length) throw new Error('Choose a JSON Canvas board with at least one node.');
  const edges: unknown = value.edges ?? [];
  if (!Array.isArray(edges) || edges.length > 5000 || value.nodes.length > 1500) throw new Error('Expected at most 1,500 cards and 5,000 connections.');
  const cards = new Map<string, CanvasCard>();
  for (const node of value.nodes as unknown[]) {
    if (!record(node)) throw new Error('Invalid Canvas node.');
    const { id, type, x, y, width, height } = node;
    if (typeof id !== 'string' || !id || cards.has(id) || !coordinate(x) || !coordinate(y) ||
        !coordinate(width) || !coordinate(height) || width < 1 || height < 1) throw new Error('Invalid Canvas card ID, size or position.');
    if (type !== 'group' && type !== 'file' && type !== 'link' && type !== 'text') throw new Error('Unsupported Canvas card type.');
    const text = type === 'group' ? node.label ?? '' : type === 'file' ? node.file : type === 'link' ? node.url : node.text;
    if (typeof text !== 'string') throw new Error(`Missing ${type} card content.`);
    cards.set(id, { id, type, x, y, width, height, text, color: color(node.color) });
  }
  const links: Connector[] = [];
  for (const edge of edges as unknown[]) {
    if (!record(edge) || typeof edge.fromNode !== 'string' || typeof edge.toNode !== 'string') throw new Error('Invalid Canvas connection.');
    const from = cards.get(edge.fromNode);
    const to = cards.get(edge.toNode);
    if (!from || !to) throw new Error('A Canvas connection points to a missing card.');
    links.push({ from, to, fromSide: side(edge.fromSide), toSide: side(edge.toSide),
      fromArrow: edge.fromEnd === 'arrow', toArrow: edge.toEnd !== 'none',
      label: typeof edge.label === 'string' ? edge.label : '', color: color(edge.color) });
  }
  const nodes = [...cards.values()];
  const x = Math.min(...nodes.map(n => n.x));
  const y = Math.min(...nodes.map(n => n.y));
  const width = Math.max(...nodes.map(n => n.x + n.width)) - x;
  const height = Math.max(...nodes.map(n => n.y + n.height)) - y;
  return { nodes, links, x, y, width, height };
}

export function cardAnchor(card: CanvasCard, other: CanvasCard, preferred?: Side) {
  const x = card.x + card.width / 2;
  const y = card.y + card.height / 2;
  const dx = other.x + other.width / 2 - x;
  const dy = other.y + other.height / 2 - y;
  const at = preferred ?? (Math.abs(dx) >= Math.abs(dy) ? dx < 0 ? 'left' : 'right' : dy < 0 ? 'top' : 'bottom');
  return {
    x: at === 'left' ? card.x : at === 'right' ? card.x + card.width : x,
    y: at === 'top' ? card.y : at === 'bottom' ? card.y + card.height : y,
  };
}
