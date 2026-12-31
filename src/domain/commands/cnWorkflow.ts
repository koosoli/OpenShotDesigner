/**
 * 中国版 OA 流程 writes as commands (Jamie, 2026-12-31).
 *
 * The China-edition OA panel used to write `project.cnWorkflow` through
 * free-form `updateProjectMeta` patches, which the domain-command ratchet
 * (scripts/check-command-ratchet.mjs, ceiling 0) rejects: every undo entry
 * read "Update project metadata" and the write had no name. Each OA action
 * is now a pure command over the transitions in `../cnWorkflow`, so the
 * panel dispatches with `runCommand` and the change log says what happened
 * ("Publish script to 3 departments", "Approve budget request …").
 *
 * Behaviour is unchanged: the commands apply exactly the same pure
 * transitions the panel applied inline, against the latest committed
 * project (runCommand re-runs the command inside the state updater).
 */
import type { Project } from '../../types';
import {
  addCnAttachment, cnWorkflowOf, createCnBudgetRequest, createCnExpense,
  markCnPublicationRead, publishCn, removeCnAttachment, removeCnExpense,
  transitionCnBudgetRequest, transitionCnExpense,
  type CnAttachment, type CnPublicationKind, type CnWorkflow,
} from '../cnWorkflow';
import type { CommandResult } from './types';
import { commandTimestamp } from './types';

const result = (
  project: Project, cnWorkflow: CnWorkflow, type: string, description: string, entityId?: string,
): CommandResult => ({
  project: { ...project, cnWorkflow },
  meta: { type, timestamp: commandTimestamp(), description, ...(entityId ? { entityId } : {}) },
});

export interface PublishCnInput {
  id: string; kind: CnPublicationKind; note?: string;
  fromDept: string; toDepts: string[]; snapshot: string; at: string;
}

/** Publish a numbered script / call-sheet version to the chosen departments. */
export const publishCnCommand = (project: Project, input: PublishCnInput): CommandResult => {
  if (!input.toDepts.length) throw new Error('publishCn: no recipient departments.');
  const title = input.kind === 'script' ? (project.scriptTitle || project.title) : project.title;
  return result(
    project,
    publishCn(cnWorkflowOf(project.cnWorkflow), { ...input, title }),
    'publishCn',
    `Publish ${input.kind === 'script' ? 'script' : 'call sheet'} to ${input.toDepts.length} department(s)`,
    input.id,
  );
};

export interface MarkCnPublicationReadInput {
  publicationId: string; dept: string; at: string;
}

/** A department marks a received version read （已读回执）. */
export const markCnPublicationReadCommand = (
  project: Project, input: MarkCnPublicationReadInput,
): CommandResult => result(
  project,
  markCnPublicationRead(cnWorkflowOf(project.cnWorkflow), input.publicationId, input.dept, input.at),
  'markCnPublicationRead',
  `Mark publication read (${input.dept})`,
  input.publicationId,
);

export type CreateCnBudgetRequestInput = Parameters<typeof createCnBudgetRequest>[1];

/** Create a budget request, as a draft or submitted for approval. */
export const createCnBudgetRequestCommand = (
  project: Project, input: CreateCnBudgetRequestInput,
): CommandResult => result(
  project,
  createCnBudgetRequest(cnWorkflowOf(project.cnWorkflow), input),
  'createCnBudgetRequest',
  `${input.submit ? 'Submit' : 'Draft'} budget request "${input.title.trim()}"`,
  input.id,
);

export type TransitionCnBudgetRequestInput = Parameters<typeof transitionCnBudgetRequest>[1];

/** One approval step on a budget request （部门领导 → 制片 → 财务）. */
export const transitionCnBudgetRequestCommand = (
  project: Project, input: TransitionCnBudgetRequestInput,
): CommandResult => result(
  project,
  transitionCnBudgetRequest(cnWorkflowOf(project.cnWorkflow), input),
  'transitionCnBudgetRequest',
  `Budget request ${input.action} (${input.actorDept})`,
  input.id,
);

export type CreateCnExpenseInput = Parameters<typeof createCnExpense>[1];

/** Record a reimbursement or a plain expense. */
export const createCnExpenseCommand = (
  project: Project, input: CreateCnExpenseInput,
): CommandResult => result(
  project,
  createCnExpense(cnWorkflowOf(project.cnWorkflow), input),
  'createCnExpense',
  `${input.kind === 'reimbursement' && input.submit ? 'Submit' : 'Record'} ${input.kind} "${input.title.trim()}"`,
  input.id,
);

export type TransitionCnExpenseInput = Parameters<typeof transitionCnExpense>[1];

/** One approval step on a reimbursement. */
export const transitionCnExpenseCommand = (
  project: Project, input: TransitionCnExpenseInput,
): CommandResult => result(
  project,
  transitionCnExpense(cnWorkflowOf(project.cnWorkflow), input),
  'transitionCnExpense',
  `Reimbursement ${input.action} (${input.actorDept})`,
  input.id,
);

export interface RemoveCnExpenseInput { id: string }

/** Delete a reimbursement / expense record. */
export const removeCnExpenseCommand = (
  project: Project, input: RemoveCnExpenseInput,
): CommandResult => result(
  project,
  removeCnExpense(cnWorkflowOf(project.cnWorkflow), input.id),
  'removeCnExpense',
  'Delete expense record',
  input.id,
);

export interface AddCnAttachmentInput {
  target: 'budget' | 'expense'; itemId: string; attachment: CnAttachment;
}

/** Attach an invoice / image / spreadsheet to a budget or expense item. */
export const addCnAttachmentCommand = (
  project: Project, input: AddCnAttachmentInput,
): CommandResult => result(
  project,
  addCnAttachment(cnWorkflowOf(project.cnWorkflow), input.target, input.itemId, input.attachment),
  'addCnAttachment',
  `Attach "${input.attachment.name}"`,
  input.itemId,
);

export interface RemoveCnAttachmentInput {
  target: 'budget' | 'expense'; itemId: string; attachmentId: string;
}

/** Remove an attachment from a budget or expense item. */
export const removeCnAttachmentCommand = (
  project: Project, input: RemoveCnAttachmentInput,
): CommandResult => result(
  project,
  removeCnAttachment(cnWorkflowOf(project.cnWorkflow), input.target, input.itemId, input.attachmentId),
  'removeCnAttachment',
  'Remove attachment',
  input.itemId,
);
