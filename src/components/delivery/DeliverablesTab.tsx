import React, { useState } from 'react';
import { Copy, PackageCheck, Plus, Trash2 } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import {
  addDeliverableCommand, ASPECTS, countByStatus, DELIVERABLE_PRESETS, DELIVERABLE_STATUSES, duplicateDeliverable,
  formatDuration, isOverdue, localIsoDate, newDeliverable, parseDuration, removeDeliverableCommand, updateDeliverableCommand,
} from '../../domain/client/delivery';
import type { Deliverable, DeliverableStatus } from '../../domain/client/types';
import { EmptyState } from '../common/EmptyState';
import { buttonClass, Field, inputClass, primaryButtonClass, TextField } from './shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import type { I18nKey } from '../../i18n/dictionary';

/** Display labels for domain deliverable statuses/presets; values stay untouched. */
const STATUS_LABEL_KEYS: Record<DeliverableStatus, I18nKey> = {
  todo: 'delivery.status.todo',
  editing: 'delivery.status.editing',
  review: 'delivery.status.review',
  approved: 'delivery.status.approved',
  delivered: 'delivery.status.delivered',
};
const PRESET_LABEL_KEYS: Record<string, I18nKey> = {
  master: 'delivery.preset.master',
  vertical: 'delivery.preset.vertical',
  subtitled: 'delivery.preset.subtitled',
  teaser: 'delivery.preset.teaser',
};

const CUSTOM = 'custom';

export const DeliverablesTab: React.FC = () => {
  const { t } = useLanguage();
  const { activeCnEntry } = useWorkspaceUI();
  // 摄影组交接（Jamie, 2026-12-30): 母版/竖版剪辑版/字幕版/预告片
  // are post deliverables, not camera handover items — hide the preset
  // buttons when this panel was opened from the camera department.
  // Other departments and the original edition keep them.
  const hidePresets = activeCnEntry?.startsWith('camera:') ?? false;
  const { project, runCommand } = useFloorPlan();
  const [filter, setFilter] = useState<DeliverableStatus | 'all'>('all');
  const items = project.deliverables ?? [];
  const counts = countByStatus(items);
  const today = localIsoDate();
  const overdue = items.filter((item) => isOverdue(item, today)).length;
  const shown = items.filter((item) => filter === 'all' || item.status === filter);

  const add = (item: Deliverable) => {
    runCommand(addDeliverableCommand, { item }, { domain: 'project' });
    setFilter('all');
  };
  const update = (id: string, patch: Partial<Deliverable>) =>
    runCommand(updateDeliverableCommand, { id, patch }, { domain: 'project' });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={primaryButtonClass} onClick={() => add(newDeliverable())}>
          <Plus className="size-3.5" /> {t('delivery.addDeliverable')}
        </button>
        {!hidePresets && DELIVERABLE_PRESETS.map((preset) => (
          <button key={preset.id} type="button" className={buttonClass} onClick={() => add(newDeliverable(preset.values))}>
            {PRESET_LABEL_KEYS[preset.id] ? t(PRESET_LABEL_KEYS[preset.id]) : preset.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<PackageCheck className="size-6" />} title={t('delivery.emptyTitle')} offerExamples={false}>
          {t('delivery.emptyHint')}
        </EmptyState>
      ) : (
        <>
          <div role="group" aria-label={t('delivery.filterByStatus')} className="flex flex-wrap items-center gap-1.5">
            {[{ id: 'all' as const, label: t('delivery.all') }, ...DELIVERABLE_STATUSES.map((status) => ({ id: status.id, label: t(STATUS_LABEL_KEYS[status.id]) }))].map((status) => (
              <button
                key={status.id}
                type="button"
                aria-pressed={filter === status.id}
                onClick={() => setFilter(status.id)}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${filter === status.id ? 'border-accent bg-accent text-white' : 'border-line text-ink-muted hover:bg-surface-sunken'}`}
              >
                {status.label} <span className="tabular-nums">{status.id === 'all' ? items.length : counts[status.id]}</span>
              </button>
            ))}
            {overdue > 0 && <span role="status" className="text-xs font-semibold text-rose-600">{t('delivery.overdueCount', { count: overdue })}</span>}
          </div>

          {shown.length === 0 && <p className="text-xs text-ink-muted">{t('delivery.nothingWithStatus')}</p>}
          <ul className="flex flex-col gap-3">
            {shown.map((item) => {
              const late = isOverdue(item, today);
              const custom = item.aspect !== undefined && !ASPECTS.some((aspect) => aspect === item.aspect);
              const name = item.title || t('delivery.untitled');
              return (
                <li key={item.id} aria-label={name} className={`rounded-xl border bg-surface p-3 ${late ? 'border-rose-500' : 'border-line'}`}>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
                    <TextField label={t('delivery.title')} className="col-span-2 md:col-span-4" value={item.title} placeholder={t('delivery.titlePlaceholder')} onCommit={(title) => update(item.id, { title })} />
                    <Field label={t('schedule.status')} className="col-span-2">
                      <select className={inputClass} value={item.status} onChange={(event) => update(item.id, { status: event.target.value as DeliverableStatus })}>
                        {DELIVERABLE_STATUSES.map((status) => <option key={status.id} value={status.id}>{t(STATUS_LABEL_KEYS[status.id])}</option>)}
                      </select>
                    </Field>
                    <Field label={t('delivery.aspect')}>
                      <select
                        className={inputClass}
                        value={custom ? CUSTOM : item.aspect ?? ''}
                        onChange={(event) => update(item.id, { aspect: event.target.value === CUSTOM ? '' : event.target.value || undefined })}
                      >
                        <option value="">{t('delivery.notSet')}</option>
                        {ASPECTS.map((aspect) => <option key={aspect} value={aspect}>{aspect}</option>)}
                        <option value={CUSTOM}>{t('delivery.custom')}</option>
                      </select>
                    </Field>
                    {custom && <TextField label={t('delivery.customAspect')} value={item.aspect ?? ''} placeholder="2.39:1" onCommit={(aspect) => update(item.id, { aspect })} />}
                    <TextField
                      label={t('delivery.duration')}
                      value={formatDuration(item.durationSeconds)}
                      placeholder="m:ss"
                      onCommit={(text) => {
                        const durationSeconds = parseDuration(text);
                        if (durationSeconds !== undefined || !text.trim()) update(item.id, { durationSeconds });
                      }}
                    />
                    <TextField label={t('delivery.version')} value={item.version ?? ''} placeholder="v1" onCommit={(version) => update(item.id, { version })} />
                    <Field label={late ? t('delivery.dueDateOverdue') : t('delivery.dueDate')}>
                      <input type="date" className={`${inputClass} ${late ? 'border-rose-500 text-rose-600' : ''}`} value={item.dueDate ?? ''} onChange={(event) => update(item.id, { dueDate: event.target.value || undefined })} />
                    </Field>
                    <TextField label={t('inspector.notes')} multiline className="col-span-2 md:col-span-6" value={item.notes ?? ''} onCommit={(notes) => update(item.id, { notes })} />
                  </div>
                  <div className="mt-2 flex justify-end gap-2">
                    <button type="button" className={buttonClass} aria-label={t('delivery.duplicateLabel', { name })} onClick={() => add(duplicateDeliverable(item))}>
                      <Copy className="size-3.5" /> {t('common.duplicate')}
                    </button>
                    <button type="button" className={buttonClass} aria-label={t('delivery.deleteLabel', { name })} onClick={() => runCommand(removeDeliverableCommand, { id: item.id }, { domain: 'project' })}>
                      <Trash2 className="size-3.5" /> {t('common.delete')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
};
