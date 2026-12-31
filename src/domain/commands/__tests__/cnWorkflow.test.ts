/**
 * 中国版 OA commands: the panel's nine writes as named pure commands
 * (ratchet ceiling 0). Same transitions as domain/cnWorkflow, applied to
 * the committed project, each with its own undo description.
 */
import { describe, expect, it } from 'vitest';
import type { Project } from '../../../types';
import {
  addCnAttachmentCommand, createCnBudgetRequestCommand, createCnExpenseCommand,
  markCnPublicationReadCommand, publishCnCommand, removeCnAttachmentCommand,
  removeCnExpenseCommand, transitionCnBudgetRequestCommand, transitionCnExpenseCommand,
} from '..';

const at = '2026-12-31T15:00:00.000Z';
const project = (overrides: Partial<Project> = {}): Project =>
  ({ id: 'p', title: '片名', scriptTitle: '剧本名', setups: [], activeSetupId: '', ...overrides }) as unknown as Project;

describe('cnWorkflow commands', () => {
  it('publishes with the script title from the project and marks read', () => {
    const published = publishCnCommand(project(), {
      id: 'pub1', kind: 'script', fromDept: 'directing', toDepts: ['camera', 'art'],
      snapshot: '第一场', at,
    });
    expect(published.project.cnWorkflow?.publications[0]).toMatchObject({
      version: 1, title: '剧本名', toDepts: ['camera', 'art'],
    });
    expect(published.meta).toMatchObject({ type: 'publishCn', entityId: 'pub1' });
    expect(published.meta.description).toContain('Publish script');
    expect(() => publishCnCommand(project(), {
      id: 'x', kind: 'script', fromDept: 'directing', toDepts: [], snapshot: '', at,
    })).toThrow(/no recipient/);

    const read = markCnPublicationReadCommand(published.project, { publicationId: 'pub1', dept: 'camera', at });
    expect(read.project.cnWorkflow?.publications[0].readBy.camera).toBe(at);
    expect(read.meta.type).toBe('markCnPublicationRead');
  });

  it('runs the budget three-level approval through commands', () => {
    let current = createCnBudgetRequestCommand(project(), {
      id: 'r1', dept: 'art', title: '置景木料', amount: 50000, taxRatePercent: 13, submit: true, at,
    }).project;
    expect(current.cnWorkflow?.budgetRequests[0]).toMatchObject({ status: 'submitted', taxRatePercent: 13 });
    // 制片不能跳过部门领导.
    current = transitionCnBudgetRequestCommand(current, { id: 'r1', action: 'approve', actorDept: 'production', at }).project;
    expect(current.cnWorkflow?.budgetRequests[0].status).toBe('submitted');
    current = transitionCnBudgetRequestCommand(current, { id: 'r1', action: 'leader_approve', actorDept: 'art', at }).project;
    current = transitionCnBudgetRequestCommand(current, { id: 'r1', action: 'approve', actorDept: 'production', at }).project;
    const done = transitionCnBudgetRequestCommand(current, { id: 'r1', action: 'finance_done', actorDept: 'finance', at });
    expect(done.project.cnWorkflow?.budgetRequests[0].status).toBe('finance_done');
    expect(done.meta.description).toContain('finance_done');
  });

  it('records expenses, approves reimbursement, attaches and deletes', () => {
    let current = createCnExpenseCommand(project(), {
      id: 'e1', kind: 'reimbursement', dept: 'camera', title: '打车', amount: 120, submit: true, at,
    }).project;
    current = transitionCnExpenseCommand(current, { id: 'e1', action: 'leader_approve', actorDept: 'camera', at }).project;
    current = transitionCnExpenseCommand(current, { id: 'e1', action: 'approve', actorDept: 'production', at }).project;
    current = transitionCnExpenseCommand(current, { id: 'e1', action: 'pay', actorDept: 'finance', at }).project;
    expect(current.cnWorkflow?.expenses?.[0].status).toBe('paid');

    const attachment = { id: 'a1', name: '发票.pdf', type: 'application/pdf', size: 3, dataUrl: 'data:,x', addedAt: at };
    current = addCnAttachmentCommand(current, { target: 'expense', itemId: 'e1', attachment }).project;
    expect(current.cnWorkflow?.expenses?.[0].attachments?.[0].name).toBe('发票.pdf');
    current = removeCnAttachmentCommand(current, { target: 'expense', itemId: 'e1', attachmentId: 'a1' }).project;
    expect(current.cnWorkflow?.expenses?.[0].attachments).toEqual([]);

    const removed = removeCnExpenseCommand(current, { id: 'e1' });
    expect(removed.project.cnWorkflow?.expenses).toEqual([]);
    expect(removed.meta.type).toBe('removeCnExpense');
  });
});
