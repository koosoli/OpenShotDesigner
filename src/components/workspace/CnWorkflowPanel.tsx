import { useMemo, useState } from 'react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';
import { cnDepartmentLabel } from '../../i18n/workspaceLabels';
import { CN_DEPARTMENTS } from '../../domain/workspace';
import { createId } from '../../domain/ids';
import {
  addCnAttachment, cnWorkflowOf, createCnBudgetRequest, createCnExpense, markCnPublicationRead, publishCn,
  removeCnAttachment, removeCnExpense, transitionCnBudgetRequest, transitionCnExpense,
  type CnAttachment, type CnExpenseKind, type CnPublicationKind,
} from '../../domain/cnWorkflow';

/** 附件上传 (Jamie, 2026-12-31): each 预算/支出/报销 item gets an upload
 *  button for invoices, images and spreadsheets; files ride in the
 *  project as data URLs (local-first), listed with download + delete. */
function CnAttachments({ target, itemId, attachments }: {
  target: 'budget' | 'expense'; itemId: string; attachments?: CnAttachment[];
}) {
  const { t } = useLanguage();
  const { updateProjectMeta } = useFloorPlan();
  const onFiles = (files: FileList | null) => {
    if (!files) return;
    for (const file of [...files]) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const attachment: CnAttachment = {
          id: createId('cnatt'), name: file.name, type: file.type,
          size: file.size, dataUrl: reader.result, addedAt: new Date().toISOString(),
        };
        updateProjectMeta((prev) => ({
          cnWorkflow: addCnAttachment(cnWorkflowOf(prev.cnWorkflow), target, itemId, attachment),
        }));
      };
      reader.readAsDataURL(file);
    }
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5" data-cn-attachments={itemId}>
      {(attachments ?? []).map((attachment) => (
        <span key={attachment.id} className="inline-flex items-center gap-1 rounded bg-surface-muted px-1.5 py-0.5">
          <a href={attachment.dataUrl} download={attachment.name} data-cn-attachment-link
            className="max-w-40 truncate underline">{attachment.name}</a>
          <button type="button" aria-label={t('cn.oa.deleteAttachment')} data-cn-attachment-delete
            className="text-ink-muted hover:text-red-500"
            onClick={() => updateProjectMeta((prev) => ({
              cnWorkflow: removeCnAttachment(cnWorkflowOf(prev.cnWorkflow), target, itemId, attachment.id),
            }))}>×</button>
        </span>
      ))}
      <label className={`${ghostCls} cursor-pointer`} data-cn-attachment-upload
        title={t('cn.oa.attachmentHint')}>
        {t('cn.oa.uploadAttachment')}
        <input type="file" multiple className="hidden" data-cn-attachment-input
          accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.xlsx,.xls,.csv,.doc,.docx,image/*,application/pdf"
          onChange={(event) => { onFiles(event.target.files); event.target.value = ''; }} />
      </label>
    </span>
  );
}

/**
 * 中国版 OA 流程 panels (Jamie, 2026-12-30): 剧本/通告发布下发 and
 * 预算申请审核， like a company OA — numbered versions, chosen
 * recipient departments, read receipts, approval steps, all recorded.
 * Only in the China edition; the department comes from the navigation
 * entry clicked.
 */

const deptOfEntry = (activeCnEntry: string | null): string | null =>
  activeCnEntry ? activeCnEntry.split(':')[0] : null;

const boxCls = 'shrink-0 border-b border-line bg-surface px-3 py-2 text-xs';
const btnCls = 'rounded-md bg-accent px-2.5 py-1 font-semibold text-white disabled:opacity-40';
const ghostCls = 'rounded-md border border-line-strong px-2.5 py-1 font-semibold disabled:opacity-40';
const inputCls = 'rounded-md border border-line-strong bg-field px-2 py-1';

export function CnPublicationPanel({ kind }: { kind: CnPublicationKind }) {
  const { t, edition } = useLanguage();
  const { project, updateProjectMeta } = useFloorPlan();
  const { activeCnEntry } = useWorkspaceUI();
  const dept = deptOfEntry(activeCnEntry);
  const workflow = cnWorkflowOf(project.cnWorkflow);
  const others = CN_DEPARTMENTS.map((item) => item.id).filter((id) => id !== dept);
  const [selected, setSelected] = useState<string[] | null>(null);
  const [note, setNote] = useState('');
  const chosen = selected ?? others;
  if (edition !== 'cn') return null;

  const canPublish = kind === 'script'
    ? dept === 'directing' || dept === null
    : dept === 'production' || dept === 'directing' || dept === null;
  const received = workflow.publications
    .filter((item) => item.kind === kind
      && (dept === null || item.toDepts.includes(dept) || item.fromDept === dept))
    .sort((a, b) => b.version - a.version);
  const latest = received[0];

  const publish = () => {
    if (!chosen.length) return;
    const snapshot = kind === 'script'
      ? (project.scriptText?.trim()
        || (project.scriptLines ?? []).map((line) => line.text).join('\n'))
      : (project.productionDays ?? [])
        .map((day) => [day.date, day.name, day.crewCall, day.plannedWrap, day.notes]
          .filter(Boolean).join(' · '))
        .join('\n');
    updateProjectMeta((prev) => ({
      cnWorkflow: publishCn(cnWorkflowOf(prev.cnWorkflow), {
        id: createId('cnpub'), kind,
        title: kind === 'script' ? (prev.scriptTitle || prev.title) : prev.title,
        note, fromDept: dept ?? (kind === 'script' ? 'directing' : 'production'),
        toDepts: chosen, snapshot, at: new Date().toISOString(),
      }),
    }));
    setNote('');
  };

  return (
    <section className={boxCls} data-cn-oa={kind}>
      <div className="font-bold">
        {t(kind === 'script' ? 'cn.oa.publishScript' : 'cn.oa.publishCallSheet')}
      </div>
      {canPublish && (
        <div className="mt-1 space-y-1.5">
          <p className="text-ink-muted">{t('cn.oa.publishHint')}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold">{t('cn.oa.publishTo')}</span>
            <label className="flex items-center gap-1">
              <input type="checkbox" data-cn-oa-select-all
                checked={chosen.length === others.length}
                onChange={(event) => setSelected(event.target.checked ? others : [])} />
              {t('cn.oa.selectAll')}
            </label>
            {others.map((id) => (
              <label key={id} className="flex items-center gap-1">
                <input type="checkbox" data-cn-oa-dept={id} checked={chosen.includes(id)}
                  onChange={(event) => setSelected(event.target.checked
                    ? [...chosen, id] : chosen.filter((item) => item !== id))} />
                {cnDepartmentLabel(t, id)}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input className={inputCls} value={note} placeholder={t('cn.oa.note')}
              onChange={(event) => setNote(event.target.value)} />
            <button type="button" className={btnCls} data-cn-oa-publish
              disabled={!chosen.length} onClick={publish}>{t('cn.oa.publish')}</button>
          </div>
        </div>
      )}
      <div className="mt-1.5">
        <span className="font-semibold">{t('cn.oa.received')}</span>
        {!latest && <span className="ml-2 text-ink-muted">{t('cn.oa.none')}</span>}
        {latest && (
          <div className="mt-1 space-y-1">
            <div>
              {t('cn.oa.version', { version: latest.version })}
              {' · '}{t('cn.oa.from', { dept: cnDepartmentLabel(t, latest.fromDept) })}
              {' · '}{new Date(latest.publishedAt).toLocaleString()}
              {latest.note ? ` · ${latest.note}` : ''}
              {dept && latest.toDepts.includes(dept) && !latest.readBy[dept] && (
                <button type="button" className={`${ghostCls} ml-2`} data-cn-oa-read
                  onClick={() => updateProjectMeta((prev) => ({
                    cnWorkflow: markCnPublicationRead(
                      cnWorkflowOf(prev.cnWorkflow), latest.id, dept, new Date().toISOString()),
                  }))}>{t('cn.oa.markRead')}</button>
              )}
            </div>
            <div className="flex flex-wrap gap-x-3 text-ink-muted">
              {latest.toDepts.map((id) => (
                <span key={id}>{cnDepartmentLabel(t, id)}：
                  {latest.readBy[id] ? t('cn.oa.read') : t('cn.oa.unread')}</span>
              ))}
            </div>
            {received.length > 1 && (
              <details>
                <summary className="cursor-pointer text-ink-muted">{t('cn.oa.history')}</summary>
                <ul className="mt-1 space-y-0.5 text-ink-muted">
                  {received.map((item) => (
                    <li key={item.id}>
                      {t('cn.oa.version', { version: item.version })} ·{' '}
                      {new Date(item.publishedAt).toLocaleString()} ·{' '}
                      {item.toDepts.map((id) => cnDepartmentLabel(t, id)).join('、')}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export function CnBudgetRequestsPanel() {
  const { t, edition } = useLanguage();
  const { project, updateProjectMeta } = useFloorPlan();
  const { activeCnEntry } = useWorkspaceUI();
  const dept = deptOfEntry(activeCnEntry);
  const workflow = cnWorkflowOf(project.cnWorkflow);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [taxRate, setTaxRate] = useState('');
  const [reason, setReason] = useState('');
  const [date, setDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [deptPosition, setDeptPosition] = useState('');
  const [personName, setPersonName] = useState('');
  const [review, setReview] = useState<Record<string, { note: string; amount: string }>>({});
  const visible = useMemo(() => workflow.budgetRequests
    .filter((item) => dept === null || dept === 'production' || dept === 'finance' || item.dept === dept)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  [workflow.budgetRequests, dept]);
  if (edition !== 'cn') return null;

  const create = (submit: boolean) => {
    const value = Number(amount);
    if (!title.trim() || !(value > 0)) return;
    updateProjectMeta((prev) => ({
      cnWorkflow: createCnBudgetRequest(cnWorkflowOf(prev.cnWorkflow), {
        id: createId('cnreq'), dept: dept ?? 'production', title,
        amount: value, taxRatePercent: taxRate === '' ? undefined : Number(taxRate), reason, date, quantity: Number(quantity) || undefined,
        deptPosition, personName, submit, at: new Date().toISOString(),
      }),
    }));
    setTitle(''); setAmount(''); setTaxRate(''); setReason(''); setDate(''); setQuantity(''); setDeptPosition(''); setPersonName('');
  };
  const act = (id: string, action: 'submit' | 'leader_approve' | 'approve' | 'finance_done' | 'reject' | 'modify', value?: number, note?: string) =>
    updateProjectMeta((prev) => ({
      cnWorkflow: transitionCnBudgetRequest(cnWorkflowOf(prev.cnWorkflow), {
        id, action, actorDept: dept ?? 'production', amount: value, note,
        at: new Date().toISOString(),
      }),
    }));

  return (
    <section className={boxCls} data-cn-oa="budget">
      <div className="font-bold">{t('cn.oa.budgetTitle')}</div>
      <p className="mt-0.5 text-ink-muted">{t('cn.oa.budgetHint')}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <input className={inputCls} value={title} placeholder={t('cn.oa.requestTitle')}
          data-cn-req-title onChange={(event) => setTitle(event.target.value)} />
        <input className={`${inputCls} w-28`} value={amount} inputMode="decimal"
          placeholder={t('cn.oa.amount')} data-cn-req-amount
          onChange={(event) => setAmount(event.target.value)} />
        <input className={`${inputCls} w-24`} value={taxRate} inputMode="decimal"
          placeholder={t('cn.oa.taxRate')} data-cn-req-tax-rate
          onChange={(event) => setTaxRate(event.target.value)} />
        <input className={inputCls} type="date" value={date} aria-label={t('cn.oa.date')}
          data-cn-req-date onChange={(event) => setDate(event.target.value)} />
        <input className={`${inputCls} w-20`} value={quantity} inputMode="decimal"
          placeholder={t('cn.oa.quantity')} data-cn-req-quantity
          onChange={(event) => setQuantity(event.target.value)} />
        <input className={inputCls} value={deptPosition} placeholder={t('cn.oa.deptPosition')}
          data-cn-req-dept-position onChange={(event) => setDeptPosition(event.target.value)} />
        <input className={inputCls} value={personName} placeholder={t('cn.oa.personName')}
          data-cn-req-person onChange={(event) => setPersonName(event.target.value)} />
        <input className={inputCls} value={reason} placeholder={t('cn.oa.reason')}
          data-cn-req-note-field onChange={(event) => setReason(event.target.value)} />
        <button type="button" className={ghostCls} data-cn-req-draft
          disabled={!title.trim() || !(Number(amount) > 0)} onClick={() => create(false)}>
          {t('cn.oa.saveDraft')}</button>
        <button type="button" className={btnCls} data-cn-req-submit
          disabled={!title.trim() || !(Number(amount) > 0)} onClick={() => create(true)}>
          {t('cn.oa.submit')}</button>
      </div>
      {!visible.length && <p className="mt-1.5 text-ink-muted">{t('cn.oa.noRequests')}</p>}
      <ul className="mt-1.5 space-y-1.5">
        {visible.map((item) => {
          const draft = review[item.id] ?? { note: '', amount: String(item.amount) };
          const isProduction = dept === 'production' || dept === null;
          const isFinance = dept === 'finance' || dept === null;
          const isOwnDept = dept === null || dept === item.dept;
          return (
            <li key={item.id} className="rounded-md border border-line px-2 py-1.5" data-cn-req={item.id}>
              <div className="flex flex-wrap items-center gap-x-2">
                <strong>{item.title}</strong>
                <span>{cnDepartmentLabel(t, item.dept)}</span>
                <span className="font-mono">{item.amount}</span>
                {item.approvedAmount !== undefined && item.approvedAmount !== item.amount && (
                  <span className="font-mono">→ {item.approvedAmount}</span>
                )}
                {item.taxRatePercent !== undefined && (
                  <span>{t('cn.oa.taxRate')} {item.taxRatePercent}%</span>
                )}
                <span className="rounded bg-surface-muted px-1 font-semibold">
                  {t(`cn.oa.status.${item.status}` as I18nKey)}</span>
                {item.date && <span>{t('cn.oa.date')} {item.date}</span>}
                {item.quantity !== undefined && <span>{t('cn.oa.quantity')} {item.quantity}</span>}
                {item.deptPosition && <span>{item.deptPosition}</span>}
                {item.personName && <span>{item.personName}</span>}
                {item.reason && <span className="text-ink-muted">{t('cn.oa.reason').replace(/（.*）/, '')}：{item.reason}</span>}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <CnAttachments target="budget" itemId={item.id} attachments={item.attachments} />
                {dept !== 'production' && dept !== 'finance' && ['draft', 'rejected', 'modified'].includes(item.status) && (
                  <button type="button" className={btnCls} data-cn-req-resubmit
                    onClick={() => act(item.id, 'submit',
                      item.status === 'modified' ? item.approvedAmount : undefined)}>
                    {item.status === 'draft' ? t('cn.oa.submit') : t('cn.oa.resubmit')}</button>
                )}
                {isOwnDept && item.status === 'submitted' && (
                  <>
                    <button type="button" className={btnCls} data-cn-req-leader-approve
                      onClick={() => act(item.id, 'leader_approve', undefined, draft.note)}>{t('cn.oa.leaderApprove')}</button>
                    <button type="button" className={ghostCls} data-cn-req-reject
                      onClick={() => act(item.id, 'reject', undefined, draft.note)}>{t('cn.oa.reject')}</button>
                  </>
                )}
                {isProduction && item.status === 'leader_approved' && (
                  <>
                    <input className={inputCls} value={draft.note} placeholder={t('cn.oa.reviewNote')}
                      data-cn-req-note
                      onChange={(event) => setReview({ ...review, [item.id]: { ...draft, note: event.target.value } })} />
                    <input className={`${inputCls} w-28`} value={draft.amount} inputMode="decimal"
                      placeholder={t('cn.oa.modifiedAmount')} data-cn-req-modified-amount
                      onChange={(event) => setReview({ ...review, [item.id]: { ...draft, amount: event.target.value } })} />
                    <button type="button" className={btnCls} data-cn-req-approve
                      onClick={() => act(item.id, 'approve', undefined, draft.note)}>{t('cn.oa.productionApprove')}</button>
                    <button type="button" className={ghostCls} data-cn-req-reject
                      onClick={() => act(item.id, 'reject', undefined, draft.note)}>{t('cn.oa.reject')}</button>
                    <button type="button" className={ghostCls} data-cn-req-modify
                      disabled={!(Number(draft.amount) > 0)}
                      onClick={() => act(item.id, 'modify', Number(draft.amount), draft.note)}>
                      {t('cn.oa.modify')}</button>
                  </>
                )}
                {isFinance && item.status === 'approved' && (
                  <button type="button" className={btnCls} data-cn-req-finance
                    onClick={() => act(item.id, 'finance_done')}>{t('cn.oa.financeDone')}</button>
                )}
              </div>
              <details className="mt-1">
                <summary className="cursor-pointer text-ink-muted">{t('cn.oa.history')}</summary>
                <ul className="mt-0.5 space-y-0.5 text-ink-muted">
                  {item.history.map((event, index) => (
                    <li key={index}>
                      {new Date(event.at).toLocaleString()} · {cnDepartmentLabel(t, event.actorDept)} ·{' '}
                      {t(`cn.oa.action.${event.action}` as I18nKey)}
                      {event.amount !== undefined ? ` · ${event.amount}` : ''}
                      {event.note ? ` · ${event.note}` : ''}
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}


/** 报销 / 支出 (Jamie, 2026-12-31): tabs after the budget. Reimbursement
 *  goes through production approval then paid; expense is a plain record. */
export function CnExpensePanel({ kind }: { kind: CnExpenseKind }) {
  const { t, edition } = useLanguage();
  const { project, updateProjectMeta } = useFloorPlan();
  const { activeCnEntry } = useWorkspaceUI();
  const dept = deptOfEntry(activeCnEntry);
  const workflow = cnWorkflowOf(project.cnWorkflow);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [taxRate, setTaxRate] = useState('');
  const [date, setDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [deptPosition, setDeptPosition] = useState('');
  const [personName, setPersonName] = useState('');
  const [note, setNote] = useState('');
  const visible = useMemo(() => (workflow.expenses ?? [])
    .filter((item) => item.kind === kind
      && (dept === null || dept === 'production' || dept === 'finance' || item.dept === dept))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  [workflow.expenses, dept, kind]);
  if (edition !== 'cn') return null;
  const isProduction = dept === 'production' || dept === null;
  const isFinance = dept === 'finance' || dept === null;
  const total = visible.reduce((acc, item) => acc + item.amount, 0);

  const create = (submit: boolean) => {
    const value = Number(amount);
    if (!title.trim() || !(value > 0)) return;
    updateProjectMeta((prev) => ({
      cnWorkflow: createCnExpense(cnWorkflowOf(prev.cnWorkflow), {
        id: createId('cnexp'), kind, dept: dept ?? 'production', title,
        amount: value, taxRatePercent: taxRate === '' ? undefined : Number(taxRate), date, quantity: Number(quantity) || undefined,
        deptPosition, personName, note, submit, at: new Date().toISOString(),
      }),
    }));
    setTitle(''); setAmount(''); setTaxRate(''); setDate(''); setQuantity('');
    setDeptPosition(''); setPersonName(''); setNote('');
  };
  const act = (id: string, action: 'submit' | 'leader_approve' | 'approve' | 'reject' | 'pay') =>
    updateProjectMeta((prev) => ({
      cnWorkflow: transitionCnExpense(cnWorkflowOf(prev.cnWorkflow), {
        id, action, actorDept: dept ?? 'production', at: new Date().toISOString(),
      }),
    }));
  const remove = (id: string) =>
    updateProjectMeta((prev) => ({
      cnWorkflow: removeCnExpense(cnWorkflowOf(prev.cnWorkflow), id),
    }));

  return (
    <section className={boxCls} data-cn-oa={kind}>
      <div className="font-bold">
        {t(kind === 'reimbursement' ? 'cn.oa.reimbursement' : 'cn.oa.expense')}
        <span className="ml-2 font-mono">{t('cn.oa.total')} {total}</span>
      </div>
      <p className="mt-0.5 text-ink-muted">
        {t(kind === 'reimbursement' ? 'cn.oa.reimbursementHint' : 'cn.oa.expenseHint')}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <input className={inputCls} value={title} placeholder={t('cn.oa.requestTitle')}
          data-cn-exp-title onChange={(event) => setTitle(event.target.value)} />
        <input className={`${inputCls} w-28`} value={amount} inputMode="decimal"
          placeholder={t('cn.oa.amount')} data-cn-exp-amount
          onChange={(event) => setAmount(event.target.value)} />
        <input className={`${inputCls} w-24`} value={taxRate} inputMode="decimal"
          placeholder={t('cn.oa.taxRate')} data-cn-exp-tax-rate
          onChange={(event) => setTaxRate(event.target.value)} />
        <input className={inputCls} type="date" value={date} aria-label={t('cn.oa.date')}
          data-cn-exp-date onChange={(event) => setDate(event.target.value)} />
        <input className={`${inputCls} w-20`} value={quantity} inputMode="decimal"
          placeholder={t('cn.oa.quantity')} data-cn-exp-quantity
          onChange={(event) => setQuantity(event.target.value)} />
        <input className={inputCls} value={deptPosition} placeholder={t('cn.oa.deptPosition')}
          data-cn-exp-dept-position onChange={(event) => setDeptPosition(event.target.value)} />
        <input className={inputCls} value={personName} placeholder={t('cn.oa.personName')}
          data-cn-exp-person onChange={(event) => setPersonName(event.target.value)} />
        <input className={inputCls} value={note} placeholder={t('cn.oa.reason')}
          data-cn-exp-note onChange={(event) => setNote(event.target.value)} />
        <button type="button" className={ghostCls} data-cn-exp-add
          disabled={!title.trim() || !(Number(amount) > 0)} onClick={() => create(false)}>
          {t('cn.oa.addRecord')}</button>
        {kind === 'reimbursement' && (
          <button type="button" className={btnCls} data-cn-exp-submit
            disabled={!title.trim() || !(Number(amount) > 0)} onClick={() => create(true)}>
            {t('cn.oa.submit')}</button>
        )}
      </div>
      {!visible.length && <p className="mt-1.5 text-ink-muted">{t('cn.oa.noRecords')}</p>}
      <ul className="mt-1.5 space-y-1.5">
        {visible.map((item) => (
          <li key={item.id} className="rounded-md border border-line px-2 py-1.5" data-cn-exp={item.id}>
            <div className="flex flex-wrap items-center gap-x-2">
              <strong>{item.title}</strong>
              <span>{cnDepartmentLabel(t, item.dept)}</span>
              <span className="font-mono">{item.amount}</span>
              {item.taxRatePercent !== undefined && (
                <span>{t('cn.oa.taxRate')} {item.taxRatePercent}%</span>
              )}
              <span className="rounded bg-surface-muted px-1 font-semibold">
                {t(`cn.oa.status.${item.status}` as I18nKey)}</span>
              {item.date && <span>{t('cn.oa.date')} {item.date}</span>}
              {item.quantity !== undefined && <span>{t('cn.oa.quantity')} {item.quantity}</span>}
              {item.deptPosition && <span>{item.deptPosition}</span>}
              {item.personName && <span>{item.personName}</span>}
              {item.note && <span className="text-ink-muted">{item.note}</span>}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <CnAttachments target="expense" itemId={item.id} attachments={item.attachments} />
              {kind === 'reimbursement' && dept !== 'production' && dept !== 'finance'
                && ['recorded', 'rejected'].includes(item.status) && (
                <button type="button" className={btnCls} data-cn-exp-resubmit
                  onClick={() => act(item.id, 'submit')}>{t('cn.oa.submit')}</button>
              )}
              {kind === 'reimbursement' && (dept === null || dept === item.dept)
                && item.status === 'submitted' && (
                <>
                  <button type="button" className={btnCls} data-cn-exp-leader-approve
                    onClick={() => act(item.id, 'leader_approve')}>{t('cn.oa.leaderApprove')}</button>
                  <button type="button" className={ghostCls} data-cn-exp-reject
                    onClick={() => act(item.id, 'reject')}>{t('cn.oa.reject')}</button>
                </>
              )}
              {kind === 'reimbursement' && isProduction && item.status === 'leader_approved' && (
                <>
                  <button type="button" className={btnCls} data-cn-exp-approve
                    onClick={() => act(item.id, 'approve')}>{t('cn.oa.productionApprove')}</button>
                  <button type="button" className={ghostCls} data-cn-exp-reject
                    onClick={() => act(item.id, 'reject')}>{t('cn.oa.reject')}</button>
                </>
              )}
              {kind === 'reimbursement' && isFinance && item.status === 'approved' && (
                <button type="button" className={btnCls} data-cn-exp-pay
                  onClick={() => act(item.id, 'pay')}>{t('cn.oa.pay')}</button>
              )}
              <button type="button" className={ghostCls} data-cn-exp-delete
                onClick={() => remove(item.id)}>{t('cn.oa.deleteRecord')}</button>
            </div>
            <details className="mt-1">
              <summary className="cursor-pointer text-ink-muted">{t('cn.oa.history')}</summary>
              <ul className="mt-0.5 space-y-0.5 text-ink-muted">
                {item.history.map((event, index) => (
                  <li key={index}>
                    {new Date(event.at).toLocaleString()} · {cnDepartmentLabel(t, event.actorDept)} ·{' '}
                    {t(`cn.oa.action.${event.action}` as I18nKey)}
                    {event.amount !== undefined ? ` · ${event.amount}` : ''}
                    {event.note ? ` · ${event.note}` : ''}
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
