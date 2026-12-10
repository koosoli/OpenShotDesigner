import { makeEmbeddedBlock, readEmbeddedBlock } from './writingBlocks';
import { isWritingText, writingAlignment, type WritingAlignment, type WritingBlock, type WritingBlockKind, type WritingKind, type WritingRun, type WritingTextBlock } from '../../domain/productionWriting/document';

const blockKinds: Record<string, WritingBlockKind> = {
  P: 'paragraph', DIV: 'paragraph', H1: 'heading', H2: 'subheading', H3: 'subheading',
};
const tags: Record<WritingBlockKind, string> = {
  paragraph: 'p', heading: 'h1', subheading: 'h2', bullet: 'li', numbered: 'li',
};

function alignmentOf(node: HTMLElement): WritingAlignment | undefined {
  const value = node.style.textAlign || node.getAttribute('align');
  if (value === 'left' || value === 'center' || value === 'right') return value;
  return undefined;
}

function readRuns(nodes: Iterable<Node>, inherited: Omit<WritingRun, 'text'> = {}): WritingRun[] {
  const runs: WritingRun[] = [];
  for (const node of nodes) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent) {
      runs.push({ text: node.textContent.replace(/\u00a0/g, ' '), ...inherited });
    } else if (node instanceof HTMLElement && !['SCRIPT', 'STYLE'].includes(node.tagName)) {
      if (node.tagName === 'BR') {
        runs.push({ text: '\n' });
        continue;
      }
      const style = { ...inherited };
      const weight = node.style.fontWeight;
      if (node.matches('b,strong') || weight === 'bold' || Number(weight) >= 600) style.bold = true;
      if (node.matches('i,em') || node.style.fontStyle === 'italic') style.italic = true;
      if (node.matches('u') || node.style.textDecoration.includes('underline')) style.underline = true;
      runs.push(...readRuns(node.childNodes, style));
    }
  }
  return runs;
}

function normalizeRuns(runs: WritingRun[]): WritingRun[] {
  // Browsers append a filler break so the caret can rest on the final line.
  if (runs.at(-1)?.text === '\n') runs.pop();
  return runs.reduce<WritingRun[]>((result, run) => {
    const last = result.at(-1);
    if (last && last.bold === run.bold && last.italic === run.italic && last.underline === run.underline) last.text += run.text;
    else result.push(run);
    return result;
  }, []);
}

/** Read the supported document structure. Never persist HTML or browser attributes. */
export function readWritingSurface(root: HTMLElement): WritingBlock[] {
  const blocks: WritingBlock[] = [];
  const append = (node: HTMLElement, kind: WritingBlockKind, align = alignmentOf(node)) => {
    blocks.push({ kind, ...(align ? { align } : {}), runs: normalizeRuns(readRuns(node.childNodes)) });
  };
  let inline: Node[] = [];
  const flush = () => {
    if (!inline.length) return;
    blocks.push({ kind: 'paragraph', runs: normalizeRuns(readRuns(inline)) });
    inline = [];
  };
  for (const node of root.childNodes) {
    if (node instanceof HTMLElement && node.dataset.documentBlockId) {
      flush();
      const embedded = readEmbeddedBlock(node, alignmentOf(node));
      if (embedded) blocks.push(embedded);
    } else if (node instanceof HTMLElement && node.matches('ol,ul')) {
      flush();
      const kind = node.tagName === 'OL' ? 'numbered' : 'bullet';
      for (const item of node.children) {
        if (item instanceof HTMLElement && item.tagName === 'LI') append(item, kind, alignmentOf(item) ?? alignmentOf(node));
      }
    } else if (node instanceof HTMLElement && blockKinds[node.tagName]) {
      flush();
      append(node, blockKinds[node.tagName]);
    } else {
      inline.push(node);
    }
  }
  flush();
  if (blocks.length === 1 && blocks[0].kind === 'paragraph' && !blocks[0].runs.length) return [];
  return blocks;
}

export function makeTextBlock(block: WritingTextBlock, kind: WritingKind): HTMLElement {
  const node = document.createElement(tags[block.kind]);
  node.style.textAlign = writingAlignment(block, kind);
  for (const run of block.runs) {
    let child: Node = document.createTextNode(run.text);
    for (const tag of [run.underline && 'u', run.italic && 'em', run.bold && 'strong']) {
      if (!tag) continue;
      const wrapped = document.createElement(tag);
      wrapped.append(child);
      child = wrapped;
    }
    node.append(child);
  }
  if (!node.childNodes.length || block.runs.at(-1)?.text.endsWith('\n')) node.append(document.createElement('br'));
  return node;
}

export function paintWritingSurface(root: HTMLElement, blocks: readonly WritingBlock[], kind: WritingKind, editable = false) {
  const fragment = document.createDocumentFragment();
  let list: HTMLElement | undefined;
  let listTag: string | undefined;
  for (const block of blocks.length ? blocks : [{ kind: 'paragraph' as const, runs: [] }]) {
    const node = isWritingText(block) ? makeTextBlock(block, kind) : makeEmbeddedBlock(block, kind, editable);
    if (block.kind === 'bullet' || block.kind === 'numbered') {
      const tag = block.kind === 'bullet' ? 'ul' : 'ol';
      if (!list || listTag !== tag) {
        list = document.createElement(tag);
        listTag = tag;
        fragment.append(list);
      }
      list.append(node);
    } else {
      list = undefined;
      listTag = undefined;
      fragment.append(node);
    }
  }
  root.replaceChildren(fragment);
}
