import React, { useEffect, useMemo, useState } from 'react';
import { ViewSwitcher } from '../common/ViewSwitcher';
import { TopSheetView } from './TopSheetView';
import { PanelTitle } from '../common/PanelHeader';
import { createPortal } from 'react-dom';
import { AlertTriangle, CalendarRange, ClipboardCheck, Coins, Download, FileSpreadsheet, Plus, Receipt, Trash2, Wallet } from 'lucide-react';
import { BudgetPrintView } from '../reports/BudgetPrintView';
import { PdfExportButton } from '../common/PdfExportButton';
import { waitForImages } from '../../utils/image';
import { patchPersonCommand, updateBudgetCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { createId } from '../../domain/ids';
import {
  BUDGET_CATEGORIES,
  RATE_BASIS_LABELS,
  VAT_PRESETS,
  budgetToCsv,
  deriveBudget,
  emptyBudget,
  formatMoney,
  isAboveTheLine,
} from '../../domain/budget';
import type { Person } from '../../domain/people';
import { isKeyCrew, personCategory } from '../../domain/people';
import { CN_DEPARTMENTS } from '../../domain/workspace';
import { departmentIdForPerson } from '../../domain/permissions';
import { cnDepartmentLabel } from '../../i18n/workspaceLabels';
import type { BudgetCategory, BudgetEntry, BudgetLine, EquipmentRate, ProjectBudget, RateBasis, RateCard } from '../../domain/budget';
import { RateCardFields, VatSelect } from './RateCardFields';
import { ActualsSection } from './ActualsSection';
import type { ActualsEstimateLine } from './ActualsSection';
import { useProductionNeeds } from './useProductionNeeds';
import { DayNeedsView } from './DayNeedsView';
import { downloadCsv, safeFileName } from '../../utils/download';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { CnBudgetRequestsPanel, CnExpensePanel } from '../workspace/CnWorkflowPanel';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';
import { catalogNameByEnglish } from '../../i18n/catalogDisplay';
import { budgetDetailText, budgetLabelText, budgetWarningText, equipmentCategoryText } from './displayText';
import { NumberField } from '../inspector/shared/NumberField';

/** The budget CSV keeps its BOM: Excel guesses wrong on the euro signs without one. */
const downloadText = (filename: string, text: string) =>
  downloadCsv(text, filename, { excelBom: true });

/**
 * The production budget, derived from what the project already knows.
 *
 * Crew and cast come priced from their rate cards on the Crew tab and the
 * days the schedule gives them; equipment from the plan, priced by rates
 * entered here against the master-list grouping; everything else is a hand
 * line. Nothing is stored except rates and lines (rule 37), so the numbers
 * follow the schedule as it changes.
 */
export const BudgetPanel: React.FC = () => {
  const { t, lang, edition } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { theme, setActiveRightTab } = useWorkspaceUI();
  const isLight = theme === 'light';
  const [view, setView] = useState<'budget' | 'reimbursement' | 'expense' | 'topsheet' | 'actuals' | 'needs'>('budget');
  const [printing, setPrinting] = useState(false);

  // Mount the print document, let images decode, print, unmount — the same
  // dance the schedule does, so the logo is never missing from the printout.
  useEffect(() => {
    if (!printing) return;
    const unmount = () => setPrinting(false);
    window.addEventListener('afterprint', unmount);
    let cancelled = false;
    const printTimer = window.setTimeout(() => {
      void waitForImages(document.querySelector('.budget-print-host') ?? document.body).then(() => {
        if (!cancelled) window.print();
      });
    }, 50);
    const fallbackTimer = window.setTimeout(unmount, 15000);
    return () => {
      cancelled = true;
      window.removeEventListener('afterprint', unmount);
      window.clearTimeout(printTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [printing]);
  const budget: ProjectBudget = useMemo(() => project.budget ?? emptyBudget(), [project.budget]);
  const { shootDays, personDays, equipment } = useProductionNeeds();
  const summary = useMemo(
    () => deriveBudget({ budget, people: project.people, shootDays, personDays, equipment }),
    [budget, project.people, shootDays, personDays, equipment],
  );
  const { currency, defaultVatPercent } = summary.settings;

  const inputCls = `min-h-[30px] w-full rounded-md border px-2 py-1 text-xs outline-none ${
    'border-line-strong bg-field text-ink focus:border-accent'
  }`;
  const labelCls = `text-[10px] font-bold uppercase tracking-wider text-ink-muted`;
  const cardCls = `rounded-xl border p-3 border-line bg-surface`;
  const mutedCls = 'text-ink-muted';
  const money = (value: number) => formatMoney(value, currency);

  const mutateBudget = (fn: (current: ProjectBudget) => ProjectBudget) =>
    runCommand(updateBudgetCommand, { update: (budget) => fn(budget ?? emptyBudget()) }, { domain: 'project' });
  const patchBudget = (updates: Partial<ProjectBudget>) =>
    mutateBudget((current) => ({ ...current, ...updates }));
  const patchSettings = (updates: Partial<ProjectBudget['settings']>) =>
    mutateBudget((current) => ({
      ...current,
      settings: { ...current.settings, ...updates },
    }));

  const setEquipmentRate = (key: string, label: string, card: RateCard | undefined) => {
    mutateBudget((current) => {
      const others = current.equipmentRates.filter((rate) => rate.key !== key);
      if (!card) return { ...current, equipmentRates: others };
      const existing = current.equipmentRates.find((rate) => rate.key === key);
      const next: EquipmentRate = { id: existing?.id ?? createId('rate'), key, label, ...card };
      return { ...current, equipmentRates: [...others, next] };
    });
  };

  const addLine = (category: BudgetCategory = 'other') =>
    mutateBudget((current) => ({
      ...current,
      lines: [...current.lines, { id: createId('budget'), category, label: '', amount: 0, basis: 'flat' }],
    }));
  const patchLine = (id: string, updates: Partial<BudgetLine>) =>
    mutateBudget((current) => ({
      ...current,
      lines: current.lines.map((line) => (line.id === id ? { ...line, ...updates } : line)),
    }));
  const removeLine = (id: string) =>
    mutateBudget((current) => ({
      ...current,
      lines: current.lines.filter((line) => line.id !== id),
    }));

  const exportCsv = () =>
    downloadText(`Budget_${safeFileName(project.title, 'Production')}.csv`, budgetToCsv(summary));

  // A quantity of nought is a decision, not a missing number, so the row says
  // so: struck through and priced at nothing, the way a producer would put a
  // pencil through a line they are not buying this time round.
  const entryRow = (entry: BudgetEntry) => (
    <tr key={entry.id} className={`border-t border-line ${entry.quantity === 0 ? 'opacity-60' : ''}`}>
      <td className="py-1.5 pr-2">
        <div className={`font-semibold ${entry.quantity === 0 ? 'line-through' : ''}`}>{catalogNameByEnglish(t, lang, budgetLabelText(t, entry.label))}</div>
        {entry.quantity === 0 && <div className={`text-[10px] ${mutedCls}`}>{t('budget.struckNote')}</div>}
        {entry.detail && <div className={`text-[10px] ${mutedCls}`}>{budgetDetailText(t, lang, entry.detail)}</div>}
        {entry.warning && (
          <div className="text-[10px] text-amber-600 flex items-center gap-1"><AlertTriangle className="w-3 h-3" />{budgetWarningText(t, entry.warning)}</div>
        )}
      </td>
      <td className={`py-1.5 pr-2 text-right font-mono whitespace-nowrap ${mutedCls}`}>
        {money(entry.rate)} {t(`budget.rateBasis.${entry.basis}` as I18nKey)}
      </td>
      <td className="py-1.5 pr-2 text-right font-mono">{entry.basis === 'flat' ? '' : `${entry.units} d`}{entry.quantity === 1 ? '' : ` ×${entry.quantity}`}</td>
      <td className="py-1.5 pr-2 text-right font-mono">{money(entry.net)}</td>
      <td className={`py-1.5 pr-2 text-right font-mono ${mutedCls}`}>{entry.vatPercent}%</td>
      <td className="py-1.5 text-right font-mono font-bold">{money(entry.gross)}</td>
    </tr>
  );

  const people = useMemo(() => (project.people ?? []).filter((p) => p.kind === 'crew' || p.kind === 'cast' || p.kind === 'talent'), [project.people]);
  const patchPerson = (id: string, updates: Partial<Person>) =>
    runCommand(patchPersonCommand, { personId: id, updates }, { domain: 'people' });
  const entryById = new Map(summary.entries.map((entry) => [entry.id, entry] as const));
  const aboveLine = people.filter((p) => isAboveTheLine(p));
  const belowLine = people.filter((p) => !isAboveTheLine(p));
  /* 中国版预算按部门，不分线上/线下 (Jamie, 2026-12-31): people grouped
     by their CN department (same membership rule as the crew list). */
  const cnDeptOf = (person: Person): string =>
    isKeyCrew(person) ? 'keycrew'
    : personCategory(person) === 'actor' ? 'cast'
    : personCategory(person) === 'other' ? 'other'
    : departmentIdForPerson(person.department);
  /* 主创人员不进预算分组 (Jamie, 2026-12-31): the keycrew fold is dropped
     from the CN budget page; their data stays, other departments remain. */
  const cnDeptGroups = CN_DEPARTMENTS
    .filter((dept) => dept.id !== 'keycrew')
    .map((dept) => ({ id: dept.id, list: people.filter((person) => cnDeptOf(person) === dept.id) }))
    .filter((group) => group.list.length > 0);

  /** One person: rate fields inline, the days the schedule gives them, what that costs. */
  const personRow = (person: Person) => {
    const entry = entryById.get(`person:${person.id}`);
    const days = personDays.get(person.id) ?? 0;
    const above = isAboveTheLine(person);
    return (
      <div key={person.id} className={`grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] gap-2 items-start rounded-lg border p-2 border-line`}>
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate">{person.displayName}</div>
          <div className={`text-[10px] ${mutedCls}`}>{[person.role, person.department, person.kind === 'crew' ? undefined : t(`budget.personKind.${person.kind}` as I18nKey)].filter(Boolean).join(' · ') || '—'} · {t(days === 1 ? 'budget.daysCountOne' : 'budget.daysCountMany', { count: days })}</div>
          {edition !== 'cn' && (
          <label className={`mt-1 inline-flex items-center gap-1 text-[10px] ${mutedCls}`}>
            <input type="checkbox" checked={above} onChange={(e) => patchPerson(person.id, { aboveTheLine: e.target.checked })} className="accent-emerald-600" />
            {t('budget.category.above_the_line')}
          </label>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <RateCardFields value={person.rateCard} onChange={(rateCard) => patchPerson(person.id, { rateCard })} currency={currency} defaultVatPercent={defaultVatPercent} inputCls={inputCls} labelCls={labelCls} />
        </div>
        <div className="text-right font-mono text-xs min-w-[110px]">
          {entry ? (
            <>
              <div className={mutedCls}>{t('budget.netAmount', { amount: money(entry.net) })}</div>
              <div className="font-bold">{money(entry.gross)}</div>
              {entry.warning && <div className="text-[10px] text-amber-600 font-sans">{budgetWarningText(t, entry.warning)}</div>}
            </>
          ) : (
            <div className="text-[10px] text-amber-600 font-sans">{t('budget.noRateYet')}</div>
          )}
        </div>
      </div>
    );
  };

  const unpricedPeople = summary.unpriced.filter((item) => item.kind === 'person');
  const unpricedEquipment = equipment.filter((item) => !budget.equipmentRates.some((rate) => rate.key === item.key));
  const actualsLines = useMemo<ActualsEstimateLine[]>(() => {
    const lines = new Map<string, ActualsEstimateLine>();
    for (const entry of summary.entries) {
      lines.set(entry.id, {
        id: entry.id,
        category: entry.category,
        label: entry.label,
        detail: entry.detail,
        plannedNet: entry.net,
      });
    }
    for (const person of people) {
      const id = `person:${person.id}`;
      if (lines.has(id)) continue;
      const category: BudgetCategory = isAboveTheLine(person)
        ? 'above_the_line'
        : person.kind === 'crew' ? 'crew' : 'cast';
      lines.set(id, {
        id,
        category,
        label: person.displayName,
        detail: [person.role, person.department, t('budget.noPlannedRate')].filter(Boolean).join(' · '),
      });
    }
    for (const item of equipment) {
      const id = `equipment:${item.key}`;
      if (lines.has(id)) continue;
      lines.set(id, {
        id,
        category: 'equipment',
        label: item.label,
        detail: `${item.category}${item.quantity > 1 ? ` · ×${item.quantity}` : ''} · ${t('budget.noPlannedRate')}`,
      });
    }
    return [...lines.values()];
  }, [equipment, people, summary.entries, t]);

  const headerSubtitle = <>{t(shootDays === 1 ? 'budget.shootingDayOne' : 'budget.shootingDaysMany', { count: shootDays })} · {view === 'actuals' ? t(actualsLines.length === 1 ? 'budget.budgetLineOne' : 'budget.budgetLinesMany', { count: actualsLines.length }) : t(summary.entries.length === 1 ? 'budget.pricedLineOne' : 'budget.pricedLinesMany', { count: summary.entries.length })} · {t('budget.subtitleTotal', { amount: money(summary.total) })}</>;
  /* 中国版六个模式做成顶栏左侧大图标按钮 (Jamie, 2026-12-31): each one
     the size of the old left title block (36px icon tile + text-base label),
     click to switch, current highlighted. 原版 keeps the title + small
     switcher on the right, unchanged. */
  const cnModes = [
    { id: 'budget' as const, icon: Coins, label: t('workspace.budget') },
    { id: 'reimbursement' as const, icon: Receipt, label: t('cn.oa.reimbursement') },
    { id: 'expense' as const, icon: Wallet, label: t('cn.oa.expense') },
    { id: 'topsheet' as const, icon: FileSpreadsheet, label: t('budget.topSheet') },
    /* 实际支出模式删掉 (Jamie, 2026-12-31): CN edition only; the
       original edition keeps its actuals view below. */
    { id: 'needs' as const, icon: CalendarRange, label: t('budget.dayNeeds') },
  ];
  const exportButtons = view === 'budget' && (
    <>
      <PdfExportButton onClick={() => setPrinting(true)} title={t('budget.downloadPdfTitle')} />
      <button onClick={exportCsv} className={`h-8 px-2.5 rounded-md border text-[10px] font-black flex items-center gap-1.5 bg-field border-line-strong hover:border-emerald-500`}>
        <Download className="w-3.5 h-3.5" /> CSV
      </button>
    </>
  );

  return (
    <div className={`h-full flex flex-col ${isLight ? 'bg-[#f3f5f7] text-slate-900' : 'bg-slate-950 text-slate-100'}`}>
      <header className={`shrink-0 border-b px-4 py-2 min-h-12 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 bg-surface border-line`}>
        {edition === 'cn' ? (
          <>
            <div role="group" aria-label={t('budget.viewLabel')} className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-2">
              {cnModes.map((mode) => {
                const active = mode.id === view;
                const Icon = mode.icon;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    data-budget-mode={mode.id}
                    aria-pressed={active}
                    aria-label={mode.label}
                    title={mode.label}
                    onClick={() => setView(mode.id)}
                    className={`flex shrink-0 items-center gap-3 rounded-xl px-2 py-1 text-left transition-colors ${active ? 'bg-accent-soft' : 'hover:bg-surface-hover'}`}
                  >
                    <span className={`grid size-9 shrink-0 place-items-center rounded-[.75rem] [&_svg]:size-[18px] ${active ? 'bg-surface text-accent-ink' : 'bg-surface-sunken text-ink-muted'}`}>
                      <Icon />
                    </span>
                    <span className={`whitespace-nowrap text-base font-semibold tracking-tight ${active ? 'text-ink' : 'text-ink-muted'}`}>{mode.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">
              <p className="max-w-xs text-right text-xs leading-relaxed text-ink-muted wrap-anywhere">{headerSubtitle}</p>
              {exportButtons}
            </div>
          </>
        ) : (
          <>
            <PanelTitle
              icon={<Coins />}
              title={view === 'budget' ? t('workspace.budget') : view === 'reimbursement' ? t('cn.oa.reimbursement') : view === 'expense' ? t('cn.oa.expense') : view === 'topsheet' ? t('budget.topSheet') : view === 'actuals' ? t('budget.actuals') : t('budget.dayNeeds')}
              subtitle={headerSubtitle}
            />
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
              <ViewSwitcher
                label={t('budget.viewLabel')}
                value={view}
                onChange={setView}
                items={[
                  { id: 'budget', icon: Coins, label: t('workspace.budget') },
                  { id: 'topsheet', icon: FileSpreadsheet, label: t('budget.topSheet') },
                  { id: 'actuals', icon: ClipboardCheck, label: t('budget.actuals') },
                  { id: 'needs', icon: CalendarRange, label: t('budget.dayNeeds') },
                ]}
              />
              {exportButtons}
            </div>
          </>
        )}
      </header>

      {view !== 'reimbursement' && view !== 'expense' && <CnBudgetRequestsPanel />}
      {(view === 'reimbursement' || view === 'expense') && (
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <CnExpensePanel kind={view} />
        </div>
      )}
      {printing && createPortal(
        <div className="budget-print-host">
          <BudgetPrintView productionTitle={project.title} company={project.productionCompany} logo={project.logo} summary={summary} />
        </div>,
        document.body,
      )}

      {view === 'actuals' && edition !== 'cn' && (
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
          <ActualsSection
            budget={budget}
            onPatch={patchBudget}
            currency={currency}
            estimatedNet={summary.net}
            entries={summary.entries}
            availableEntries={actualsLines}
            people={(project.people ?? []).map((person) => ({ id: person.id, displayName: person.displayName }))}
            categoryTotals={summary.categories}
            isLight={isLight}
          />
        </div>
      )}

      {view === 'needs' && <DayNeedsView isLight={isLight} />}
      {view === 'topsheet' && <TopSheetView productionTitle={project.title} summary={summary} actuals={budget.actuals ?? []} />}
      {view === 'budget' && (
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
          {/* Settings (original edition only; CN edition drops this block, Jamie 2026-12-31). */}
          {edition !== 'cn' && (
          <section className={cardCls}>
            <h3 className={`text-[10px] font-black uppercase tracking-wider mb-2 ${mutedCls}`}>{t('common.settings')}</h3>
            <div className="grid grid-cols-2 @2xl/workspace:grid-cols-4 gap-3">
              <label className="block space-y-1">
                <span className={labelCls}>{t('budget.currency')}</span>
                {/* Dropdown, not free text (Jamie, 2026-12-30: 货币改不了）:
                    the old input reset to EUR the moment it was cleared,
                    so the code could never be retyped. Choosing saves at once. */}
                <select aria-label={t('budget.currency')} value={budget.settings.currency} onChange={(e) => patchSettings({ currency: e.target.value })} className={inputCls}>
                  {[...new Set([budget.settings.currency, 'CNY', 'USD', 'EUR', 'GBP', 'JPY', 'HKD', 'TWD', 'KRW', 'AUD', 'CAD', 'CHF', 'SGD'])].map((code) => (
                    <option key={code} value={code}>{code === 'CNY' ? 'CNY 人民币' : code}</option>
                  ))}
                </select>
              </label>
              <div className="block space-y-1">
                <label htmlFor="budget-default-vat" className={`block ${labelCls}`}>{t('budget.defaultVat')}</label>
                <VatSelect
                  id="budget-default-vat"
                  value={budget.settings.defaultVatPercent}
                  defaultPercent={VAT_PRESETS[0].rates[0].percent}
                  onChange={(percent) => patchSettings({ defaultVatPercent: percent ?? VAT_PRESETS[0].rates[0].percent })}
                  className={inputCls}
                  ariaLabel={t('budget.defaultVatRate')}
                />
              </div>
              <label className="block space-y-1">
                <span className={labelCls}>{t('budget.daysPerPaidWeek')}</span>
                <NumberField min={1} max={7} integer live value={budget.settings.weekDays} onCommit={(weekDays) => patchSettings({ weekDays })} className={inputCls} />
              </label>
              <label className="block space-y-1">
                <span className={labelCls}>{t('budget.contingencyPercent')}</span>
                <input type="number" min={0} step={0.5} value={budget.settings.contingencyPercent ?? ''} placeholder="0" onChange={(e) => patchSettings({ contingencyPercent: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)) })} className={inputCls} />
              </label>
            </div>
            <p className={`mt-2 text-[10px] ${mutedCls}`}>
              {t('budget.settingsNote')}
              {shootDays === 0 && t('budget.noShootDaysNote')}
            </p>
          </section>
          )}

          {/* Totals first: the figure the reader came for. CN edition drops
              the net/VAT/gross summary card (Jamie, 2026-12-31). */}
          {edition !== 'cn' && (
          <section className={`${cardCls} budget-summary`}>
            <div className="grid grid-cols-2 @2xl/workspace:grid-cols-4 gap-3">
              {([['budget.net', summary.net], ['budget.vat', summary.vat], ['budget.gross', summary.gross], ['budget.totalInclContingency', summary.total]] as Array<[I18nKey, number]>).map(([labelKey, value]) => (
                <div key={labelKey}>
                  <div className={labelCls}>{t(labelKey)}</div>
                  <div className="mt-1 text-lg font-semibold tabular-nums wrap-anywhere">{money(value)}</div>
                </div>
              ))}
            </div>
            <div className={`mt-2 text-[10px] ${mutedCls}`}>
              {t('budget.aboveBelowGross', { above: money(summary.aboveTheLine.gross), below: money(summary.belowTheLine.gross) })}
            </div>
            {summary.vatByRate.length > 1 && (
              <div className={`mt-2 text-[10px] ${mutedCls}`}>
                {t('budget.vatByRate', { rows: summary.vatByRate.map((bucket) => t('budget.vatByRateRow', { percent: bucket.percent, net: money(bucket.net), vat: money(bucket.vat) })).join(' · ') })}
              </div>
            )}
          </section>
          )}

          {/* Every crew and cast member, priced or not, with the rate right
              here: a budget that only lists the people who already have one
              reads as "no cast and crew" to anyone opening it fresh. */}
          {edition === 'cn' ? (
            cnDeptGroups.length === 0 ? (
              <section className={cardCls}><p className={`text-[10px] ${mutedCls}`}>{t('budget.nobodyHere')}</p></section>
            ) : cnDeptGroups.map(({ id, list }) => (
              <details key={id} data-budget-dept={id} className={`${cardCls} group`}>
                <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-baseline justify-between gap-2 mb-1">
                  <h3 className={`text-[10px] font-black uppercase tracking-wider ${mutedCls}`}>{cnDepartmentLabel(t, id)}</h3>
                  <div className="text-xs font-mono flex items-center gap-2"><b>{money(list.reduce((acc, person) => acc + (entryById.get(`person:${person.id}`)?.gross ?? 0), 0))}</b><span className="transition-transform group-open:rotate-90">›</span></div>
                </summary>
                <div className="space-y-1.5">{list.map(personRow)}</div>
              </details>
            ))
          ) : ([
            { titleKey: 'budget.category.above_the_line', list: aboveLine, hintKey: 'budget.aboveLineHint', above: true },
            { titleKey: 'budget.belowLineTitle', list: belowLine, hintKey: 'budget.belowLineHint', above: false },
          ] as Array<{ titleKey: I18nKey; list: Person[]; hintKey: I18nKey; above: boolean }>).map(({ titleKey, list, hintKey, above }) => (
            <details key={titleKey} className={`${cardCls} group`}>
              <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-baseline justify-between gap-2 mb-1">
                <h3 className={`text-[10px] font-black uppercase tracking-wider ${mutedCls}`}>{t(titleKey)}</h3>
                <div className="text-xs font-mono flex items-center gap-2"><b>{money((above ? summary.aboveTheLine : summary.categories.filter((c) => c.category === 'crew' || c.category === 'cast').reduce((acc, c) => ({ gross: acc.gross + c.gross }), { gross: 0 })).gross)}</b><span className="transition-transform group-open:rotate-90">›</span></div>
              </summary>
              <p className={`text-[10px] mb-2 ${mutedCls}`}>{t(hintKey)}</p>
              {list.length === 0 && <p className={`text-[10px] ${mutedCls}`}>{t('budget.nobodyHere')}</p>}
              <div className="space-y-1.5">{list.map(personRow)}</div>
            </details>
          ))}

          {summary.categories.filter((category) => !['above_the_line', 'crew', 'cast'].includes(category.category) && (edition !== 'cn' || category.category !== 'equipment')).map((category) => (
            <details key={category.category} className={`${cardCls} group`}>
              <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-baseline justify-between gap-2 mb-1">
                <h3 className={`text-[10px] font-black uppercase tracking-wider ${mutedCls}`}>{t(`budget.category.${category.category}` as I18nKey)}</h3>
                <div className="text-xs font-mono flex items-center gap-2"><span className={mutedCls}>{t('budget.netAmount', { amount: money(category.net) })} · </span><b>{money(category.gross)}</b><span className="transition-transform group-open:rotate-90">›</span></div>
              </summary>
              <table className="w-full text-xs">
                <thead>
                  <tr className={`text-[10px] uppercase ${mutedCls}`}>
                    <th className="text-left font-bold py-1">{t('budget.item')}</th>
                    <th className="text-right font-bold py-1">{t('budget.rate')}</th>
                    <th className="text-right font-bold py-1">{t('budget.days')}</th>
                    <th className="text-right font-bold py-1">{t('budget.net')}</th>
                    <th className="text-right font-bold py-1">{t('budget.vat')}</th>
                    <th className="text-right font-bold py-1">{t('budget.gross')}</th>
                  </tr>
                </thead>
                <tbody>{category.entries.map(entryRow)}</tbody>
              </table>
            </details>
          ))}

          {/* Equipment rates (original edition only; CN edition drops 器材费用, Jamie 2026-12-31). */}
          {edition !== 'cn' && (
          <section className={cardCls}>
            <h3 className={`text-[10px] font-black uppercase tracking-wider mb-1 ${mutedCls}`}>{t('budget.equipmentRates')}</h3>
            <p className={`text-[10px] mb-2 ${mutedCls}`}>
              {t('budget.equipmentRatesNote')}
              {equipment.length === 0 && t('budget.noEquipmentOnPlan')}
            </p>
            <div className="space-y-1.5">
              {equipment.map((item) => {
                const rate = budget.equipmentRates.find((candidate) => candidate.key === item.key);
                return (
                  <div key={item.key} className={`grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2 items-start rounded-lg border p-2 border-line`}>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{catalogNameByEnglish(t, lang, item.label)}</div>
                      <div className={`text-[10px] ${mutedCls}`}>{equipmentCategoryText(t, lang, item.category)} · ×{item.quantity} · {t(item.days === 1 ? 'budget.daysOnSetOne' : 'budget.daysOnSetMany', { count: item.days })} · {item.setupNames.join(', ')}</div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <RateCardFields
                        value={rate ? { amount: rate.amount, basis: rate.basis, ...(rate.vatPercent !== undefined ? { vatPercent: rate.vatPercent } : {}) } : undefined}
                        onChange={(card) => setEquipmentRate(item.key, item.label, card)}
                        currency={currency}
                        defaultVatPercent={defaultVatPercent}
                        inputCls={inputCls}
                        labelCls={labelCls}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          )}

          {/* Hand lines: everything with no other home. CN edition drops
              the other-costs block; existing lines stay in the data
              (Jamie, 2026-12-31). */}
          {edition !== 'cn' && (
          <section className={cardCls}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className={`text-[10px] font-black uppercase tracking-wider ${mutedCls}`}>{t('budget.otherCosts')}</h3>
              <button onClick={() => addLine()} className="h-7 px-2 rounded-md bg-emerald-700 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1"><Plus className="w-3 h-3" /> {t('budget.addLine')}</button>
            </div>
            {budget.lines.length === 0 && <p className={`text-[10px] ${mutedCls}`}>{t('budget.otherCostsHint')}</p>}
            <div className="space-y-2">
              {budget.lines.map((line) => (
                <div key={line.id} className={`rounded-lg border p-2 grid grid-cols-2 sm:grid-cols-[minmax(0,1.4fr)_auto_auto_auto_auto] gap-2 items-end border-line`}>
                  <label className="block space-y-1 col-span-2 sm:col-span-1">
                    <span className={labelCls}>{t('budget.item')}</span>
                    <input value={line.label} onChange={(e) => patchLine(line.id, { label: e.target.value })} placeholder={t('budget.linePlaceholder')} className={inputCls} />
                  </label>
                  <label className="block space-y-1">
                    <span className={labelCls}>{t('budget.categoryLabel')}</span>
                    <select value={line.category} onChange={(e) => patchLine(line.id, { category: e.target.value as BudgetCategory })} className={`${inputCls} !w-auto`}>
                      {BUDGET_CATEGORIES.map((category) => <option key={category.key} value={category.key}>{t(`budget.category.${category.key}` as I18nKey)}</option>)}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className={labelCls}>{t('budget.amountCurrency', { currency })}</span>
                    <div className="flex gap-1">
                      <NumberField min={0} live value={line.amount} onCommit={(amount) => patchLine(line.id, { amount })} className={`${inputCls} !w-24`} />
                      <select value={line.basis} aria-label={t('budget.basis')} onChange={(e) => patchLine(line.id, { basis: e.target.value as RateBasis })} className={`${inputCls} !w-auto`}>
                        {(Object.keys(RATE_BASIS_LABELS) as RateBasis[]).map((key) => <option key={key} value={key}>{t(`budget.rateBasis.${key}` as I18nKey)}</option>)}
                      </select>
                    </div>
                  </label>
                  <label className="block space-y-1">
                    <span className={labelCls}>{line.basis === 'flat' ? t('budget.qty') : t('budget.daysTimesQty')}</span>
                    <div className="flex gap-1">
                      {line.basis !== 'flat' && (
                        <input type="number" min={0} value={line.units ?? ''} placeholder={String(shootDays)} aria-label={t('budget.blankEveryDay')} title={t('budget.blankEveryDay')} onChange={(e) => patchLine(line.id, { units: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)) })} className={`${inputCls} !w-16`} />
                      )}
                      {/* Zero is allowed, and means it: a line struck for this
                          version of the budget prices as nothing rather than
                          being silently put back at one. Negatives are not a
                          quantity, and a cleared field is "unspecified", which
                          the domain reads as one. */}
                      <NumberField min={0} live allowEmpty placeholder="1" value={line.quantity} aria-label={t('budget.quantityStrikeTitle')} title={t('budget.quantityStrikeTitle')} onCommit={(quantity) => patchLine(line.id, { quantity })} className={`${inputCls} !w-14`} />
                    </div>
                  </label>
                  <div className="flex items-end gap-1">
                    <div className="block space-y-1">
                      <label htmlFor={`vat-${line.id}`} className={`block ${labelCls}`}>{t('budget.vat')}</label>
                      <VatSelect id={`vat-${line.id}`} value={line.vatPercent} defaultPercent={defaultVatPercent} onChange={(percent) => patchLine(line.id, { vatPercent: percent })} className={`${inputCls} !w-auto`} />
                    </div>
                    <button onClick={() => removeLine(line.id)} title={t('budget.removeLine')} aria-label={t('budget.removeNamed', { name: line.label || t('budget.lineFallback') })} className="h-[30px] w-8 rounded-md text-slate-400 hover:text-rose-500 flex items-center justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          </section>
          )}

          {(unpricedPeople.length > 0 || (edition !== 'cn' && unpricedEquipment.length > 0)) && (
            <section className={`rounded-xl border p-3 border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/20`}>
              <h3 className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> {t('budget.notYetPriced')}</h3>
              {unpricedPeople.length > 0 && (
                <p className="text-[11px] mt-1">
                  {t('budget.unpricedPeople', { count: unpricedPeople.length, names: unpricedPeople.map((item) => item.label).join(', ') })}
                  <button onClick={() => setActiveRightTab('contacts')} className="underline font-semibold">{t('budget.addRatesOnCrewTab')}</button>
                </p>
              )}
              {edition !== 'cn' && unpricedEquipment.length > 0 && (
                <p className="text-[11px] mt-1">{t(unpricedEquipment.length === 1 ? 'budget.unpricedEquipmentOne' : 'budget.unpricedEquipmentMany', { count: unpricedEquipment.length })}</p>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
