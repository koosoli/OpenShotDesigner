import { describe, expect, it } from 'vitest';
import {
  addCnAttachment, createCnBudgetRequest, createCnExpense, emptyCnWorkflow, latestCnPublicationFor,
  markCnPublicationRead, publishCn, removeCnAttachment, removeCnExpense, transitionCnBudgetRequest,
  transitionCnExpense,
} from '../cnWorkflow';

const at = '2026-12-30T10:00:00.000Z';

describe('中国版 OA 流程', () => {
  it('剧本发布下发：版本递增、只发选中的部门、已读留痕', () => {
    let wf = publishCn(emptyCnWorkflow(), {
      id: 'p1', kind: 'script', title: '剧本 v1', fromDept: 'directing',
      toDepts: ['camera', 'art'], snapshot: '第一场', at,
    });
    wf = publishCn(wf, {
      id: 'p2', kind: 'script', title: '剧本 v2', fromDept: 'directing',
      toDepts: ['camera'], snapshot: '第一场改', at,
    });
    expect(wf.publications.map((item) => item.version)).toEqual([1, 2]);
    expect(latestCnPublicationFor(wf, 'script', 'camera')?.version).toBe(2);
    // 美术组只收到 v1，看不到没发给它的 v2。
    expect(latestCnPublicationFor(wf, 'script', 'art')?.version).toBe(1);
    expect(latestCnPublicationFor(wf, 'script', 'sound')).toBeUndefined();
    wf = markCnPublicationRead(wf, 'p2', 'camera', at);
    wf = markCnPublicationRead(wf, 'p2', 'camera', at); // 重复已读不重复留痕
    const p2 = wf.publications.find((item) => item.id === 'p2')!;
    expect(p2.readBy.camera).toBe(at);
    expect(p2.history.map((event) => event.action)).toEqual(['publish', 'read']);
  });

  it('预算申请三级审批：提交→领导同意→制片修改→重提→领导同意→制片同意→财务，全程留痕', () => {
    let wf = createCnBudgetRequest(emptyCnWorkflow(), {
      id: 'r1', dept: 'art', title: '置景木料', amount: 50000, submit: true, at,
    });
    expect(wf.budgetRequests[0].status).toBe('submitted');
    // 制片不能跳过部门领导。
    wf = transitionCnBudgetRequest(wf, { id: 'r1', action: 'approve', actorDept: 'production', at });
    expect(wf.budgetRequests[0].status).toBe('submitted');
    wf = transitionCnBudgetRequest(wf, { id: 'r1', action: 'leader_approve', actorDept: 'art', at });
    expect(wf.budgetRequests[0].status).toBe('leader_approved');
    wf = transitionCnBudgetRequest(wf, {
      id: 'r1', action: 'modify', actorDept: 'production', amount: 42000, note: '按四万二', at,
    });
    expect(wf.budgetRequests[0]).toMatchObject({ status: 'modified', approvedAmount: 42000 });
    wf = transitionCnBudgetRequest(wf, {
      id: 'r1', action: 'submit', actorDept: 'art', amount: 42000, at,
    });
    wf = transitionCnBudgetRequest(wf, { id: 'r1', action: 'leader_approve', actorDept: 'art', at });
    wf = transitionCnBudgetRequest(wf, { id: 'r1', action: 'approve', actorDept: 'production', at });
    expect(wf.budgetRequests[0].status).toBe('approved'); // 待财务
    wf = transitionCnBudgetRequest(wf, { id: 'r1', action: 'finance_done', actorDept: 'finance', at });
    expect(wf.budgetRequests[0].status).toBe('finance_done');
    expect(wf.budgetRequests[0].history.map((event) => event.action))
      .toEqual(['create', 'submit', 'leader_approve', 'modify', 'submit', 'leader_approve', 'approve', 'finance_done']);
    const after = transitionCnBudgetRequest(wf, { id: 'r1', action: 'reject', actorDept: 'production', at });
    expect(after.budgetRequests[0].status).toBe('finance_done');
  });

  it('报销三级审批：提交→领导同意→制片同意→财务报销；支出只记录可删；非法流转不动', () => {
    let wf = createCnExpense(emptyCnWorkflow(), {
      id: 'e1', kind: 'reimbursement', dept: 'camera', title: '打车', amount: 120,
      date: '2026-12-31', quantity: 2, deptPosition: '摄影助理', personName: '小王',
      note: '夜戏', submit: true, at,
    });
    expect(wf.expenses?.[0]).toMatchObject({ status: 'submitted', quantity: 2, personName: '小王' });
    wf = transitionCnExpense(wf, { id: 'e1', action: 'pay', actorDept: 'production', at });
    expect(wf.expenses?.[0].status).toBe('submitted');
    wf = transitionCnExpense(wf, { id: 'e1', action: 'approve', actorDept: 'production', at });
    expect(wf.expenses?.[0].status).toBe('submitted'); // 制片不能跳过领导
    wf = transitionCnExpense(wf, { id: 'e1', action: 'leader_approve', actorDept: 'camera', at });
    wf = transitionCnExpense(wf, { id: 'e1', action: 'approve', actorDept: 'production', at });
    wf = transitionCnExpense(wf, { id: 'e1', action: 'pay', actorDept: 'finance', at });
    expect(wf.expenses?.[0].status).toBe('paid');
    expect(wf.expenses?.[0].history.map((event) => event.action))
      .toEqual(['create', 'submit', 'leader_approve', 'approve', 'pay']);
    wf = createCnExpense(wf, {
      id: 'e2', kind: 'expense', dept: 'camera', title: '电池', amount: 800, submit: true, at,
    });
    expect(wf.expenses?.[1].status).toBe('recorded');
    wf = removeCnExpense(wf, 'e2');
    expect(wf.expenses).toHaveLength(1);
  });

  it('税率自己填 + 附件挂具体项目：预算/报销都带税率，附件可加可删', () => {
    let wf = createCnBudgetRequest(emptyCnWorkflow(), {
      id: 'r9', dept: 'art', title: '木料', amount: 1000, taxRatePercent: 13, submit: false, at,
    });
    wf = createCnExpense(wf, {
      id: 'e9', kind: 'reimbursement', dept: 'art', title: '油漆', amount: 200,
      taxRatePercent: 6, submit: true, at,
    });
    expect(wf.budgetRequests[0].taxRatePercent).toBe(13);
    expect(wf.expenses?.[0].taxRatePercent).toBe(6);
    const att = { id: 'a1', name: '发票.pdf', type: 'application/pdf', size: 10, dataUrl: 'data:application/pdf;base64,AA==', addedAt: at };
    wf = addCnAttachment(wf, 'budget', 'r9', att);
    wf = addCnAttachment(wf, 'expense', 'e9', { ...att, id: 'a2', name: '清单.xlsx' });
    expect(wf.budgetRequests[0].attachments?.map((a) => a.name)).toEqual(['发票.pdf']);
    expect(wf.expenses?.[0].attachments?.map((a) => a.name)).toEqual(['清单.xlsx']);
    wf = removeCnAttachment(wf, 'budget', 'r9', 'a1');
    expect(wf.budgetRequests[0].attachments).toEqual([]);
    expect(wf.expenses?.[0].attachments).toHaveLength(1);
  });
});
