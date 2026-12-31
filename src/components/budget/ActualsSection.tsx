import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { createId } from '../../domain/ids';
import { actualsByCategory, BUDGET_CATEGORIES,
  actualsVariance,
  formatMoney,
  roundMoney,
  setEntryActual,
  sumActuals,
  varianceByEntry,
  type BudgetActual,
  type BudgetCategory,
  type BudgetEntry,
  type ProjectBudget,
} from '../../domain/budget';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';
import { catalogNameByEnglish } from '../../i18n/catalogDisplay';
import { budgetDetailText, budgetLabelText } from './displayText';
import { NumberField } from '../inspector/shared/NumberField';

/**
 * Actuals — money that actually left the account, logged as it is paid.
 *
 * The rest of this panel derives; this section records. The two meet in one
 * line at the bottom: spent against the derived net, spoken only once at
 * least one receipt exists (an empty ledger is not "on budget", it is
 * "nobody has typed anything yet").
 */
export interface ActualsSectionProps {
  budget: ProjectBudget;
  onPatch: (updates: Partial<ProjectBudget>) => void;
  currency: string;
  /** The derived net total, when the budget has enough to produce one. */
  estimatedNet?: number;
  /**
   * The estimate's own lines, so a spend can be attached to the line it
   * belongs to — "Alex wants more money" becomes a variance on his row.
   */
  entries?: BudgetEntry[];
  /** Every row the Budget tab knows, including equipment/people without rates. */
  availableEntries?: ActualsEstimateLine[];
  /** Cast and crew by name, attachable even before anyone priced them. */
  people?: Array<{ id: string; displayName: string }>;
  /** The estimate rolled up per category — the cost report's left column. */
  categoryTotals?: Array<{ category: import('../../domain/budget').BudgetCategory; label: string; net: number }>;
  isLight: boolean;
}

export interface ActualsEstimateLine {
  id: string;
  category: BudgetCategory;
  label: string;
  detail?: string;
  /** Unknown until the Budget tab has a usable rate; never silently zero. */
  plannedNet?: number;
}

export const ActualsSection: React.FC<ActualsSectionProps> = ({
  budget,
  onPatch,
  currency,
  estimatedNet,
  entries,
  availableEntries,
  people,
  categoryTotals,
  isLight,
}) => {
  const { t, lang } = useLanguage();
  const actuals = budget.actuals ?? [];
  const [draftLabel, setDraftLabel] = useState('');
  const [draftAmount, setDraftAmount] = useState('');
  const [draftCategory, setDraftCategory] = useState<BudgetCategory>('other');

  const inputCls = `w-full text-xs rounded-md border px-2 py-1.5 ${
    'border-line-strong bg-field'
  }`;
  const labelCls = `text-[10px] font-semibold text-ink-muted`;
  const cardCls = `rounded-xl border p-3 border-slate-200 dark:border-slate-800/60 bg-slate-50 dark:bg-slate-900/40`;

  const patchActuals = (next: BudgetActual[]) =>
    onPatch({ actuals: next.length > 0 ? next : undefined });

  const addEntry = () => {
    const amount = Number(draftAmount);
    if (!draftLabel.trim() || !Number.isFinite(amount) || amount <= 0) return;
    patchActuals([
      ...actuals,
      { id: createId('actual'), category: draftCategory, label: draftLabel.trim(), amount: roundMoney(amount) },
    ]);
    setDraftLabel('');
    setDraftAmount('');
    setDraftCategory('other');
  };

  const variance = actualsVariance(actuals, estimatedNet);
  const total = sumActuals(actuals);
  const lineVariances = entries ? varianceByEntry(actuals, entries) : [];
  const exactActualLines: ActualsEstimateLine[] = availableEntries ?? (entries ?? []).map((entry) => ({
    id: entry.id,
    category: entry.category,
    label: entry.label,
    detail: entry.detail,
    plannedNet: entry.net,
  }));

  // The cost report's top sheet: one row per category the production has an
  // estimate or a receipt for — Estimate | Actual | Difference, the three
  // columns every film budgeting tool prints (Movie Magic calls it the
  // comparison; the numbers here are net like everything else on this panel).
  const spentByCategory = new Map(actualsByCategory(actuals).map((row) => [row.category, row.total] as const));
  const categorySheet = (() => {
    if (actuals.length === 0) return [];
    const labels = new Map((categoryTotals ?? []).map((row) => [row.category, row.label] as const));
    const order: import('../../domain/budget').BudgetCategory[] = [];
    for (const row of categoryTotals ?? []) order.push(row.category);
    for (const row of actualsByCategory(actuals)) if (!order.includes(row.category)) order.push(row.category);
    return order.map((category) => {
      const estimate = (categoryTotals ?? []).find((row) => row.category === category)?.net ?? null;
      const spent = spentByCategory.get(category) ?? 0;
      return {
        category,
        label: labels.get(category) ?? category,
        estimate,
        spent,
        over: estimate === null ? null : Math.round((spent - estimate) * 100) / 100,
      };
    });
  })();

  /** Options for "attach to": every person BY NAME (priced or not — the
      whole point is correcting Alex's number before a rate exists), then the
      estimate's other lines. Person options write `person:<id>` directly, so
      the variance table finds them whether or not deriveBudget prices them
      yet; an unpriced target simply shows an unknown estimate. */
  const personOptions = (people ?? []).slice().sort((a, b) => a.displayName.localeCompare(b.displayName));
  const entryOptions = (entries ?? [])
    .slice()
    .reverse()
    .filter((entry) => !entry.id.startsWith('person:'));
  const attachLabel = (entryId: string | undefined): string => {
    if (!entryId) return t('budget.notAttached');
    const person = personOptions.find((candidate) => `person:${candidate.id}` === entryId);
    if (person) return person.displayName;
    const found = (entries ?? []).find((entry) => entry.id === entryId);
    return found ? found.label : entryId;
  };
  return (
    <section className={cardCls}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className={`text-[10px] font-black uppercase tracking-wider ${labelCls}`}>{t('budget.actuals')}</h3>
        <span className={`text-[10px] ${labelCls}`}>{t('budget.actualsSubtitle')}</span>
      </div>

      {exactActualLines.length > 0 && (
        <div className={`mb-3 rounded-lg border overflow-hidden border-line bg-white dark:bg-slate-950/40`}>
          <div className={`px-3 py-2 border-b ${isLight ? 'border-slate-200 bg-white' : 'border-slate-700'}`}>
            <div className="text-[11px] font-black">{t('budget.setExactActual')}</div>
            <p className={`text-[10px] ${labelCls}`}>
              {t('budget.setExactActualHint')}
            </p>
          </div>
          <table className="w-full text-[11px]">
            <thead>
              <tr className={labelCls}>
                <th className="text-left px-3 py-1.5">{t('budget.existingLine')}</th>
                <th className="text-right px-2 py-1.5">{t('budget.planned')}</th>
                <th className="text-right px-2 py-1.5">{t('budget.exactActual')}</th>
                <th className="text-right px-3 py-1.5">{t('budget.difference')}</th>
              </tr>
            </thead>
            <tbody>
              {exactActualLines.map((estimate) => {
                const attached = actuals.filter((actual) => actual.entryId === estimate.id);
                const spent = attached.reduce((sum, actual) => sum + actual.amount, 0);
                const hasActual = attached.length > 0;
                const difference = hasActual && estimate.plannedNet !== undefined
                  ? Math.round((spent - estimate.plannedNet) * 100) / 100
                  : undefined;
                return (
                  <tr key={estimate.id} className={`border-t border-line`}>
                    <td className="px-3 py-1.5 min-w-0">
                      <div className="font-semibold truncate">{catalogNameByEnglish(t, lang, budgetLabelText(t, estimate.label))}</div>
                      <div className={`text-[10px] truncate ${labelCls}`}>{estimate.detail ? budgetDetailText(t, lang, estimate.detail) : t(`budget.category.${estimate.category}` as I18nKey)}</div>
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono">{estimate.plannedNet === undefined ? t('budget.notPriced') : formatMoney(estimate.plannedNet, currency)}</td>
                    <td className="px-2 py-1.5">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={hasActual ? spent : ''}
                        aria-label={t('budget.exactActualFor', { name: estimate.label })}
                        placeholder={t('budget.enterTotal')}
                        onChange={(event) => {
                          const amount = event.target.value === '' ? undefined : Number(event.target.value);
                          const next = setEntryActual(actuals, estimate.id, amount, {
                            category: estimate.category,
                            label: estimate.label,
                          });
                          if (next !== undefined) patchActuals(next);
                        }}
                        className={`${inputCls} !w-28 ml-auto text-right font-mono`}
                      />
                    </td>
                    <td className={`px-3 py-1.5 text-right font-mono font-bold ${
                      difference === undefined ? labelCls : difference > 0 ? 'text-warn' : difference < 0 ? 'text-ok' : ''
                    }`}>
                      {difference === undefined
                        ? '—'
                        : `${difference > 0 ? '+' : difference < 0 ? '−' : ''}${formatMoney(Math.abs(difference), currency)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <details className={`rounded-lg border p-2 border-line bg-white/70 dark:bg-slate-950/30`}>
        <summary className="cursor-pointer text-[10px] font-black uppercase tracking-wider">
          {t('budget.additionalReceipts')}
        </summary>
        <div className="pt-2">

      {actuals.length === 0 && (
        <p className={`text-[10px] mb-2 ${labelCls}`}>
          {t('budget.actualsEmptyNote')}
        </p>
      )}

      <div className="space-y-1.5">
        {actuals.map((entry) => (
          <div key={entry.id} className="space-y-1">
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_1fr_auto] gap-1.5 items-center">
            <select
              value={entry.category}
              aria-label={t('budget.categoryFor', { name: entry.label })}
              onChange={(e) =>
                patchActuals(
                  actuals.map((existing) =>
                    existing.id === entry.id
                      ? { ...existing, category: e.target.value as BudgetCategory }
                      : existing,
                  ),
                )
              }
              className={`${inputCls} !w-auto`}
            >
              {BUDGET_CATEGORIES.map((category) => (
                <option key={category.key} value={category.key}>
                  {t(`budget.category.${category.key}` as I18nKey)}
                </option>
              ))}
            </select>
            <input
              value={entry.label}
              aria-label={t('budget.labelForActual', { name: entry.label })}
              onChange={(e) =>
                patchActuals(
                  actuals.map((existing) =>
                    existing.id === entry.id ? { ...existing, label: e.target.value } : existing,
                  ),
                )
              }
              placeholder={t('budget.whatItWas')}
              className={inputCls}
            />
            <NumberField
              min={0}
              step={0.01}
              live
              value={entry.amount}
              aria-label={t('budget.amountFor', { name: entry.label })}
              onCommit={(amount) =>
                patchActuals(
                  actuals.map((existing) =>
                    existing.id === entry.id
                      ? { ...existing, amount: roundMoney(amount) }
                      : existing,
                  ),
                )
              }
              className={`${inputCls} !w-24`}
            />
            <input
              type="date"
              value={entry.date ?? ''}
              aria-label={t('budget.datePaidFor', { name: entry.label })}
              onChange={(e) =>
                patchActuals(
                  actuals.map((existing) =>
                    existing.id === entry.id
                      ? { ...existing, date: e.target.value || undefined }
                      : existing,
                  ),
                )
              }
              className={inputCls}
            />
            <button
              type="button"
              onClick={() => patchActuals(actuals.filter((existing) => existing.id !== entry.id))}
              title={t('budget.removeEntry')}
              aria-label={t('budget.removeNamed', { name: entry.label })}
              className="p-1.5 rounded-md text-slate-400 hover:text-rose-500"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          {/* Which estimated line this spend belongs to — the field that
              turns "Alex wants more" into a number on Alex's row. */}
          <select
            value={entry.entryId ?? ''}
            aria-label={t('budget.attachToLine', { name: entry.label })}
            onChange={(e) =>
              patchActuals(
                actuals.map((existing) =>
                  existing.id === entry.id
                    ? { ...existing, entryId: e.target.value || undefined }
                    : existing,
                ),
              )
            }
            className={`${inputCls} !w-auto max-w-full`}
          >
            <option value="">{t('budget.notAttached')}</option>
            {personOptions.length > 0 && (
              <optgroup label={t('budget.castAndCrew')}>
                {personOptions.map((person) => (
                  <option key={person.id} value={`person:${person.id}`}>
                    {person.displayName}
                  </option>
                ))}
              </optgroup>
            )}
            {entryOptions.length > 0 && (
              <optgroup label={t('budget.otherEstimateLines')}>
                {entryOptions.map((estimate) => (
                  <option key={estimate.id} value={estimate.id}>
                    {catalogNameByEnglish(t, lang, budgetLabelText(t, estimate.label))}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
      ))}
      </div>

      {actuals.length > 0 && (
        <div className={`mt-2 pt-2 border-t space-y-1 border-line`}>
          <div className={`text-[10px] font-black uppercase tracking-wider ${labelCls}`}>
            {t('budget.costReportTitle')}
          </div>
          <table className="w-full text-[11px]">
            <thead>
              <tr className={labelCls}>
                <th className="text-left font-bold">{t('budget.categoryLabel')}</th>
                <th className="text-right font-bold">{t('budget.estimate')}</th>
                <th className="text-right font-bold">{t('budget.actual')}</th>
                <th className="text-right font-bold">{t('budget.diff')}</th>
              </tr>
            </thead>
            <tbody>
              {categorySheet.map((row) => (
                <tr key={row.category}>
                  <td className="truncate">{t(`budget.category.${row.category}` as I18nKey)}</td>
                  <td className="text-right font-mono">{row.estimate === null ? '—' : formatMoney(row.estimate, currency)}</td>
                  <td className="text-right font-mono">{formatMoney(row.spent, currency)}</td>
                  <td className={`text-right font-mono font-semibold ${
                    row.over === null ? '' : row.over > 0 ? 'text-warn' : row.over < 0 ? 'text-ok' : ''
                  }`}>
                    {row.estimate === null
                      ? '—'
                      : `${row.over! > 0 ? '+' : row.over! < 0 ? '−' : ''}${formatMoney(Math.abs(row.over!), currency)}`}
                  </td>
                </tr>
              ))}
              {estimatedNet !== undefined && (
                <tr className={`border-t border-line font-bold`}>
                  <td>{t('budget.total')}</td>
                  <td className="text-right font-mono">{formatMoney(estimatedNet, currency)}</td>
                  <td className="text-right font-mono">{formatMoney(total, currency)}</td>
                  {variance && (
                    <td className={`text-right font-mono ${variance.over > 0 ? 'text-warn' : 'text-ok'}`}>
                      {variance.over > 0 ? '+' : variance.over < 0 ? '−' : ''}
                      {formatMoney(Math.abs(variance.over), currency)}
                    </td>
                  )}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Line detail: only lines with an attachment can speak here.
          "Alex wants more money" is a number on Alex's row, not a mood. */}
      {lineVariances.length > 0 && (
        <div className={`mt-2 pt-2 border-t space-y-0.5 border-line`}>
          <div className={`text-[10px] font-black uppercase tracking-wider ${labelCls}`}>{t('budget.byLine')}</div>
          {lineVariances.map((row) => (
            <div key={row.entryId} className="flex items-center justify-between gap-3 text-[11px]">
              <span className="truncate">{attachLabel(row.entryId)}</span>
              <span className={`font-mono font-semibold flex-shrink-0 ${
                row.over > 0 ? 'text-warn' : row.over < 0 ? 'text-ok' : ''
              }`}>
                {formatMoney(row.spent, currency)}
                {' / '}
                {row.estimate === null ? '—' : formatMoney(row.estimate, currency)}
                {row.estimate !== null && row.over !== 0 && (
                  <> ({row.over > 0 ? '+' : ''}{formatMoney(row.over, currency)})</>
                )}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Add row — committed only when it has a label and an amount, so an
          abandoned half-row never becomes junk in saved projects. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] gap-1.5 mt-2">
        <select
          value={draftCategory}
          aria-label={t('budget.newEntryCategory')}
          onChange={(e) => setDraftCategory(e.target.value as BudgetCategory)}
          className={`${inputCls} !w-auto`}
        >
          {BUDGET_CATEGORIES.map((category) => (
            <option key={category.key} value={category.key}>
              {t(`budget.category.${category.key}` as I18nKey)}
            </option>
          ))}
        </select>
        <input
          value={draftLabel}
          onChange={(e) => setDraftLabel(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addEntry()}
          placeholder={t('budget.whatWasPaidFor')}
          aria-label={t('budget.newEntryLabel')}
          className={inputCls}
        />
        <input
          type="number"
          min={0}
          step="0.01"
          value={draftAmount}
          onChange={(e) => setDraftAmount(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addEntry()}
          placeholder={`${currency}`}
          aria-label={t('budget.newEntryAmount')}
          className={`${inputCls} !w-24`}
        />
        <button
          type="button"
          onClick={addEntry}
          title={t('budget.logSpend')}
          className="h-[30px] px-2 rounded-md bg-emerald-700 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1"
        >
          <Plus className="w-3 h-3" /> {t('budget.log')}
        </button>
      </div>

      {actuals.length > 0 && (
        <div className={`flex items-center justify-between gap-3 mt-2 pt-2 border-t text-xs font-bold ${
          'border-line'
        }`}>
          <span className={labelCls}>
            {t('budget.spent')} <span className="font-mono">{formatMoney(total, currency)}</span>
          </span>
          {variance && estimatedNet !== undefined && (
            <span className={variance.over > 0 ? 'text-warn' : 'text-ok'}>
              {t(variance.over > 0 ? 'budget.overEstimate' : 'budget.underEstimate', {
                amount: formatMoney(Math.abs(variance.over), currency),
                estimate: formatMoney(estimatedNet, currency),
              })}
            </span>
          )}
        </div>
      )}
        </div>
      </details>
    </section>
  );
};
