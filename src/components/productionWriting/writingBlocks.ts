import { assetImageUrl } from '../../utils/assetImages';
import { detectLanguage, translate } from '../../i18n/dictionary';
import { fitWritingBlockWidth, writingAlignment, type WritingAlignment, type WritingImageBlock, type WritingKind, type WritingTableBlock } from '../../domain/productionWriting/document';

type EmbeddedBlock = WritingImageBlock | WritingTableBlock;

export function readEmbeddedBlock(node: HTMLElement, align?: WritingAlignment): EmbeddedBlock | undefined {
  const id = node.dataset.documentBlockId;
  const width = fitWritingBlockWidth(Number(node.dataset.width) || 1);
  if (!id) return undefined;
  const position = align ? { align } : {};
  if (node.dataset.blockKind === 'image') {
    return { kind: 'image', id, assetId: node.dataset.assetId, alt: node.dataset.alt ?? '', width, ...position };
  }
  const table = node.querySelector('table');
  if (!table?.rows.length) return undefined;
  return {
    kind: 'table', id, width, ...position,
    rows: Array.from(table.rows, (row) => Array.from(row.cells, (cell) => cell.innerText ?? cell.textContent ?? '')),
  };
}

export function setEmbeddedBlockWidth(figure: HTMLElement, width: number) {
  const fitted = fitWritingBlockWidth(width);
  figure.dataset.width = String(fitted);
  figure.style.width = `${fitted * 100}%`;
}

export function setEmbeddedBlockAlignment(figure: HTMLElement, align: WritingAlignment) {
  figure.dataset.blockAlign = align;
  figure.style.textAlign = align;
  figure.style.marginInlineStart = align === 'left' ? '0' : 'auto';
  figure.style.marginInlineEnd = align === 'right' ? '0' : 'auto';
}

export function makeEmbeddedBlock(block: EmbeddedBlock, kind: WritingKind, editable: boolean): HTMLElement {
  const figure = document.createElement('figure');
  figure.dataset.documentBlockId = block.id;
  figure.dataset.blockKind = block.kind;
  figure.contentEditable = 'false';
  figure.className = 'production-writing-block';
  setEmbeddedBlockWidth(figure, block.width);
  setEmbeddedBlockAlignment(figure, writingAlignment(block, kind));
  if (block.kind === 'image') {
    if (block.assetId) figure.dataset.assetId = block.assetId;
    figure.dataset.alt = block.alt;
    const image = document.createElement('img');
    image.alt = block.alt;
    image.draggable = false;
    figure.append(image);
    void (block.assetId ? assetImageUrl(block.assetId) : Promise.resolve(null)).then((source) => {
      if (source) image.src = source;
      else {
        const placeholder = document.createElement('span');
        placeholder.textContent = block.alt ? `Image unavailable: ${block.alt}` : 'Image unavailable';
        image.replaceWith(placeholder);
      }
    });
  } else {
    const table = document.createElement('table');
    table.setAttribute('aria-label', translate(detectLanguage(), 'writing.documentTable'));
    const header = table.createTHead();
    const body = table.createTBody();
    block.rows.forEach((row, index) => {
      const rowNode = (index === 0 ? header : body).insertRow();
      row.forEach((value) => {
        const cell = document.createElement(index === 0 ? 'th' : 'td');
        cell.textContent = value;
        if (editable) {
          cell.contentEditable = 'true';
          cell.tabIndex = 0;
        }
        rowNode.append(cell);
      });
    });
    figure.append(table);
  }
  if (editable) {
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.dataset.writingResize = 'true';
    handle.className = 'production-writing-resize';
    handle.title = translate(detectLanguage(), 'writing.resizeBlock', { kind: translate(detectLanguage(), block.kind === 'image' ? 'writing.blockKind.image' : 'writing.blockKind.table') });
    handle.setAttribute('aria-label', handle.title);
    handle.textContent = '↘';
    figure.append(handle);
  }
  return figure;
}
