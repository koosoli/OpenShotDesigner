/**
 * 中国版 OA 流程 (Jamie, 2026-12-30): like a company OA system.
 *
 * Two flows, both with a full audit trail （状态留痕）:
 *
 * 1. 发布下发 — 导演组定稿剧本 / 制片·导演定稿通告后，选择更新到
 *    哪些部门。Each publish is a numbered version with a snapshot of
 *    what was sent, the recipient departments, and per-department
 *    read receipts. Departments see the version they received, not a
 *    silently-changing live copy.
 * 2. 预算申请审核 — each department fills a budget request and submits
 *    it to 制片组； production approves / rejects / modifies (returns
 *    with an adjusted amount + note), the department can resubmit.
 *    Every step is appended to the request's history; nothing is
 *    overwritten.
 *
 * Stored on the project (`project.cnWorkflow`), absent-safe: a project
 * that never used the OA flow has none.
 */

export type CnPublicationKind = 'script' | 'callsheet';

export interface CnWorkflowEvent {
  at: string;
  /** Department that acted. */
  actorDept: string;
  action: string;
  note?: string;
  amount?: number;
}

export interface CnPublication {
  id: string;
  kind: CnPublicationKind;
  /** 1, 2, 3… per kind. */
  version: number;
  title: string;
  note?: string;
  fromDept: string;
  toDepts: string[];
  publishedAt: string;
  /** What was sent, frozen at publish time. */
  snapshot: string;
  /** deptId -> ISO time that department marked it read. */
  readBy: Record<string, string>;
  history: CnWorkflowEvent[];
}

/** 附件 (Jamie, 2026-12-31): 发票/图片/表格等文件挂在具体项目后面，
 *  以 data URL 存进项目（本地优先，无服务器），可下载、可删。 */
export interface CnAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  addedAt: string;
}

export type CnBudgetRequestStatus = 'draft' | 'submitted' | 'leader_approved' | 'approved' | 'finance_done' | 'rejected' | 'modified';

export interface CnBudgetRequest {
  id: string;
  dept: string;
  title: string;
  amount: number;
  /** 申请字段 (Jamie, 2026-12-31): 时间/名称/金额/数量/部门职位/人名/备注. */
  date?: string;
  quantity?: number;
  deptPosition?: string;
  personName?: string;
  /** 税率 % (Jamie, 2026-12-31): 金额后面自己填写，不设预设。 */
  taxRatePercent?: number;
  attachments?: CnAttachment[];
  /** Set by production when it modifies （修改） the request. */
  approvedAmount?: number;
  reason?: string;
  status: CnBudgetRequestStatus;
  createdAt: string;
  updatedAt: string;
  history: CnWorkflowEvent[];
}

export type CnExpenseKind = 'reimbursement' | 'expense';
export type CnExpenseStatus = 'recorded' | 'submitted' | 'leader_approved' | 'approved' | 'rejected' | 'paid';

/** 报销 / 支出 (Jamie, 2026-12-31): after the budget, each department
 *  records reimbursements (submitted to production for approval, then
 *  paid) and plain expenses (actual spending). Same fields as a budget
 *  request: 时间/名称/金额/数量/部门职位/人名/备注. */
export interface CnExpenseRecord {
  id: string;
  kind: CnExpenseKind;
  dept: string;
  title: string;
  amount: number;
  date?: string;
  quantity?: number;
  deptPosition?: string;
  personName?: string;
  taxRatePercent?: number;
  attachments?: CnAttachment[];
  note?: string;
  status: CnExpenseStatus;
  createdAt: string;
  updatedAt: string;
  history: CnWorkflowEvent[];
}

export interface CnWorkflow {
  publications: CnPublication[];
  budgetRequests: CnBudgetRequest[];
  expenses?: CnExpenseRecord[];
}

export const emptyCnWorkflow = (): CnWorkflow => ({ publications: [], budgetRequests: [], expenses: [] });

export const cnWorkflowOf = (value: CnWorkflow | undefined): CnWorkflow => ({
  publications: value?.publications ?? [],
  budgetRequests: value?.budgetRequests ?? [],
  expenses: value?.expenses ?? [],
});

/** Publish a new version to the chosen departments. */
export function publishCn(
  workflow: CnWorkflow,
  input: {
    id: string; kind: CnPublicationKind; title: string; note?: string;
    fromDept: string; toDepts: string[]; snapshot: string; at: string;
  },
): CnWorkflow {
  const version = workflow.publications.filter((item) => item.kind === input.kind).length + 1;
  const publication: CnPublication = {
    id: input.id, kind: input.kind, version, title: input.title,
    note: input.note?.trim() || undefined, fromDept: input.fromDept,
    toDepts: [...input.toDepts], publishedAt: input.at, snapshot: input.snapshot,
    readBy: {},
    history: [{ at: input.at, actorDept: input.fromDept, action: 'publish', note: input.note?.trim() || undefined }],
  };
  return { ...workflow, publications: [...workflow.publications, publication] };
}

/** A department marks a received version read （已读回执，留痕）. */
export function markCnPublicationRead(
  workflow: CnWorkflow, publicationId: string, dept: string, at: string,
): CnWorkflow {
  return {
    ...workflow,
    publications: workflow.publications.map((item) => {
      if (item.id !== publicationId || !item.toDepts.includes(dept) || item.readBy[dept]) return item;
      return {
        ...item,
        readBy: { ...item.readBy, [dept]: at },
        history: [...item.history, { at, actorDept: dept, action: 'read' }],
      };
    }),
  };
}

/** Latest version of a kind a department received, if any. */
export const latestCnPublicationFor = (
  workflow: CnWorkflow, kind: CnPublicationKind, dept: string | null,
): CnPublication | undefined => [...workflow.publications]
  .filter((item) => item.kind === kind && (dept === null || item.toDepts.includes(dept) || item.fromDept === dept))
  .sort((a, b) => b.version - a.version)[0];

export function createCnBudgetRequest(
  workflow: CnWorkflow,
  input: { id: string; dept: string; title: string; amount: number; reason?: string; date?: string; quantity?: number; deptPosition?: string; personName?: string; taxRatePercent?: number; submit: boolean; at: string },
): CnWorkflow {
  const request: CnBudgetRequest = {
    id: input.id, dept: input.dept, title: input.title.trim(), amount: input.amount,
    reason: input.reason?.trim() || undefined,
    date: input.date || undefined,
    quantity: input.quantity !== undefined && input.quantity > 0 ? input.quantity : undefined,
    deptPosition: input.deptPosition?.trim() || undefined,
    personName: input.personName?.trim() || undefined,
    taxRatePercent: input.taxRatePercent !== undefined && input.taxRatePercent >= 0 ? input.taxRatePercent : undefined,
    status: input.submit ? 'submitted' : 'draft',
    createdAt: input.at, updatedAt: input.at,
    history: [
      { at: input.at, actorDept: input.dept, action: 'create', amount: input.amount },
      ...(input.submit ? [{ at: input.at, actorDept: input.dept, action: 'submit', amount: input.amount }] : []),
    ],
  };
  return { ...workflow, budgetRequests: [...workflow.budgetRequests, request] };
}

/**
 * One OA step on a budget request: submit/resubmit by the department,
 * approve/reject/modify by production. Invalid transitions are a no-op
 * (the UI only offers valid ones; the domain stays safe anyway).
 */
export function transitionCnBudgetRequest(
  workflow: CnWorkflow,
  input: {
    id: string; action: 'submit' | 'leader_approve' | 'approve' | 'finance_done' | 'reject' | 'modify';
    actorDept: string; note?: string; amount?: number; at: string;
  },
): CnWorkflow {
  return {
    ...workflow,
    budgetRequests: workflow.budgetRequests.map((item) => {
      if (item.id !== input.id) return item;
      // 三级审批 (Jamie, 2026-12-31): 部门领导 → 制片 → 财务.
      const valid = input.action === 'submit'
        ? ['draft', 'rejected', 'modified'].includes(item.status)
        : input.action === 'leader_approve' ? item.status === 'submitted'
        : input.action === 'approve' ? item.status === 'leader_approved'
        : input.action === 'finance_done' ? item.status === 'approved'
        : ['submitted', 'leader_approved', 'approved'].includes(item.status);
      if (!valid) return item;
      const status: CnBudgetRequestStatus = input.action === 'submit' ? 'submitted'
        : input.action === 'leader_approve' ? 'leader_approved'
        : input.action === 'approve' ? 'approved'
        : input.action === 'finance_done' ? 'finance_done'
        : input.action === 'reject' ? 'rejected' : 'modified';
      return {
        ...item,
        status,
        amount: input.action === 'submit' && input.amount !== undefined ? input.amount : item.amount,
        approvedAmount: input.action === 'modify' ? input.amount
          : input.action === 'approve' ? (input.amount ?? item.amount)
          : item.approvedAmount,
        updatedAt: input.at,
        history: [...item.history, {
          at: input.at, actorDept: input.actorDept, action: input.action,
          note: input.note?.trim() || undefined,
          amount: input.amount ?? item.amount,
        }],
      };
    }),
  };
}

export function createCnExpense(
  workflow: CnWorkflow,
  input: { id: string; kind: CnExpenseKind; dept: string; title: string; amount: number; date?: string; quantity?: number; deptPosition?: string; personName?: string; taxRatePercent?: number; note?: string; submit: boolean; at: string },
): CnWorkflow {
  const record: CnExpenseRecord = {
    id: input.id, kind: input.kind, dept: input.dept, title: input.title.trim(), amount: input.amount,
    date: input.date || undefined,
    quantity: input.quantity !== undefined && input.quantity > 0 ? input.quantity : undefined,
    deptPosition: input.deptPosition?.trim() || undefined,
    personName: input.personName?.trim() || undefined,
    taxRatePercent: input.taxRatePercent !== undefined && input.taxRatePercent >= 0 ? input.taxRatePercent : undefined,
    note: input.note?.trim() || undefined,
    status: input.kind === 'reimbursement' && input.submit ? 'submitted' : 'recorded',
    createdAt: input.at, updatedAt: input.at,
    history: [
      { at: input.at, actorDept: input.dept, action: 'create', amount: input.amount },
      ...(input.kind === 'reimbursement' && input.submit
        ? [{ at: input.at, actorDept: input.dept, action: 'submit', amount: input.amount }] : []),
    ],
  };
  return { ...workflow, expenses: [...(workflow.expenses ?? []), record] };
}

/** Reimbursement OA steps; plain expenses only get recorded/removed. */
export function transitionCnExpense(
  workflow: CnWorkflow,
  input: { id: string; action: 'submit' | 'leader_approve' | 'approve' | 'reject' | 'pay'; actorDept: string; note?: string; at: string },
): CnWorkflow {
  return {
    ...workflow,
    expenses: (workflow.expenses ?? []).map((item) => {
      if (item.id !== input.id || item.kind !== 'reimbursement') return item;
      const valid = input.action === 'submit' ? ['recorded', 'rejected'].includes(item.status)
        : input.action === 'leader_approve' ? item.status === 'submitted'
        : input.action === 'approve' ? item.status === 'leader_approved'
        : input.action === 'pay' ? item.status === 'approved'
        : ['submitted', 'leader_approved', 'approved'].includes(item.status);
      if (!valid) return item;
      const status: CnExpenseStatus = input.action === 'submit' ? 'submitted'
        : input.action === 'leader_approve' ? 'leader_approved'
        : input.action === 'approve' ? 'approved'
        : input.action === 'reject' ? 'rejected' : 'paid';
      return {
        ...item, status, updatedAt: input.at,
        history: [...item.history, { at: input.at, actorDept: input.actorDept, action: input.action, note: input.note?.trim() || undefined, amount: item.amount }],
      };
    }),
  };
}

export function removeCnExpense(workflow: CnWorkflow, id: string): CnWorkflow {
  return { ...workflow, expenses: (workflow.expenses ?? []).filter((item) => item.id !== id) };
}

/** 给预算申请 / 报销 / 支出具体项目加附件（发票、图片、表格…）。 */
export function addCnAttachment(
  workflow: CnWorkflow, target: 'budget' | 'expense', id: string, attachment: CnAttachment,
): CnWorkflow {
  if (target === 'budget') {
    return {
      ...workflow,
      budgetRequests: workflow.budgetRequests.map((item) => item.id === id
        ? { ...item, attachments: [...(item.attachments ?? []), attachment], updatedAt: attachment.addedAt }
        : item),
    };
  }
  return {
    ...workflow,
    expenses: (workflow.expenses ?? []).map((item) => item.id === id
      ? { ...item, attachments: [...(item.attachments ?? []), attachment], updatedAt: attachment.addedAt }
      : item),
  };
}

export function removeCnAttachment(
  workflow: CnWorkflow, target: 'budget' | 'expense', id: string, attachmentId: string,
): CnWorkflow {
  const strip = <T extends { attachments?: CnAttachment[] }>(item: T): T => ({
    ...item, attachments: (item.attachments ?? []).filter((a) => a.id !== attachmentId),
  });
  if (target === 'budget') {
    return { ...workflow, budgetRequests: workflow.budgetRequests.map((item) => item.id === id ? strip(item) : item) };
  }
  return { ...workflow, expenses: (workflow.expenses ?? []).map((item) => item.id === id ? strip(item) : item) };
}
