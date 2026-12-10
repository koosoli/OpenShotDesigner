import type { ProductionDocuments, WritingBlock, WritingKind } from './document';

export const productionWritingKinds = ['cover', 'synopsis', 'treatment', 'intent', 'notes'] as const;

export function mapWritingDocuments(
  documents: ProductionDocuments | undefined,
  transform: (blocks: WritingBlock[], kind: WritingKind) => WritingBlock[],
): ProductionDocuments | undefined {
  if (!documents) return undefined;
  const next: ProductionDocuments = documents.fonts ? { fonts: { ...documents.fonts } } : {};
  if (documents.coverStyle) next.coverStyle = documents.coverStyle;
  if (documents.photoCover) next.photoCover = structuredClone(documents.photoCover);
  for (const kind of productionWritingKinds) {
    if (documents[kind]) next[kind] = transform(documents[kind], kind);
  }
  return next;
}
