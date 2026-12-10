import type { Project } from '../../types';
import { plainWritingBlocks } from '../productionWriting/document';
import type { ProductionDocuments } from '../productionWriting/document';

function migrateTextFields(raw: Record<string, unknown>): Record<string, unknown> {
  const { productionCoverText, noteOfIntent, ...rest } = raw;
  const documents: ProductionDocuments = {
    ...(typeof productionCoverText === 'string' && productionCoverText !== ''
      ? { cover: plainWritingBlocks(productionCoverText, 'cover') } : {}),
    ...(typeof noteOfIntent === 'string' && noteOfIntent !== ''
      ? { intent: plainWritingBlocks(noteOfIntent, 'intent') } : {}),
    ...(rest.productionDocuments as ProductionDocuments | undefined),
  };
  return Object.keys(documents).length ? { ...rest, productionDocuments: documents } : rest;
}

export function migrateV43ToV44(raw: Record<string, unknown>): Project {
  const project = migrateTextFields(raw) as unknown as Project;
  return {
    ...project,
    schemaVersion: 44,
    ...(project.revisions ? {
      revisions: project.revisions.map((revision) => ({
        ...revision,
        snapshot: migrateTextFields(revision.snapshot as unknown as Record<string, unknown>) as unknown as Project,
      })),
    } : {}),
  };
}
