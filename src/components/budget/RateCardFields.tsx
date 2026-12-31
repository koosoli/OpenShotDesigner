import React, { useId } from 'react';
import { RATE_BASIS_LABELS } from '../../domain/budget';
import type { RateBasis, RateCard } from '../../domain/budget';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';
import { NumberField } from '../inspector/shared/NumberField';

interface VatSelectProps {
  /** Absent = the production default. */
  value: number | undefined;
  defaultPercent: number;
  onChange: (percent: number | undefined) => void;
  className: string;
  ariaLabel?: string;
  id?: string;
}

/**
 * 税率自己填写，不要预设下拉 (Jamie, 2026-12-31): plain number input,
 * type any percent. Clearing it falls back to the production default
 * (shown as the placeholder).
 */
export const VatSelect: React.FC<VatSelectProps> = ({ value, defaultPercent, onChange, className, ariaLabel, id }) => {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-1">
      <NumberField
        id={id}
        min={0}
        max={100}
        step={0.1}
        live
        allowEmpty
        value={value}
        placeholder={String(defaultPercent)}
        aria-label={ariaLabel ?? t('budget.vatRate')}
        onCommit={(percent) => onChange(percent)}
        className={`${className} !w-20`}
      />
      <span aria-hidden className="text-xs text-ink-muted">%</span>
    </div>
  );
};

interface RateCardFieldsProps {
  value: RateCard | undefined;
  onChange: (value: RateCard | undefined) => void;
  currency: string;
  defaultVatPercent: number;
  inputCls: string;
  labelCls: string;
  /** Shown above the amount; "Rate" by default. */
  label?: string;
}

/**
 * Amount, basis and VAT for one rate. Clearing the amount clears the whole
 * card: a person with no amount is unpriced, not priced at zero (rule 13).
 */
export const RateCardFields: React.FC<RateCardFieldsProps> = ({
  value,
  onChange,
  currency,
  defaultVatPercent,
  inputCls,
  labelCls,
  label,
}) => {
  const { t } = useLanguage();
  const basis: RateBasis = value?.basis ?? 'day';
  const vatId = useId();
  // Amount is an explicit argument object, never a defaulted parameter:
  // `patch({}, undefined)` used to fall back to the old amount, so the 0 in
  // the rate box could not be deleted — clearing it refilled itself.
  const patch = (updates: Partial<RateCard>, amountOverride?: { amount: number | undefined }) => {
    const amount = amountOverride ? amountOverride.amount : value?.amount;
    if (amount === undefined || !Number.isFinite(amount)) {
      onChange(undefined);
      return;
    }
    const next: RateCard = { amount, basis: updates.basis ?? basis };
    const vat = 'vatPercent' in updates ? updates.vatPercent : value?.vatPercent;
    if (vat !== undefined) next.vatPercent = vat;
    onChange(next);
  };
  return (
    <div className="grid grid-cols-[1fr_auto] gap-2 col-span-2">
      <label className="block space-y-1">
        <span className={labelCls}>{t('budget.rateNetLabel', { label: label ?? t('budget.rate'), currency })}</span>
        <div className="flex items-center gap-1">
          <NumberField
            min={0}
            step={1}
            live
            allowEmpty
            value={value?.amount}
            placeholder="450"
            aria-label={t('budget.rateNetLabel', { label: label ?? t('budget.rate'), currency })}
            onCommit={(amount) => patch({}, { amount })}
            className={inputCls}
          />
          <select
            value={basis}
            aria-label={t('budget.rateBasisLabel')}
            onChange={(event) => patch({ basis: event.target.value as RateBasis })}
            className={`${inputCls} !w-auto`}
          >
            {(Object.keys(RATE_BASIS_LABELS) as RateBasis[]).map((key) => (
              <option key={key} value={key}>{t(`budget.rateBasis.${key}` as I18nKey)}</option>
            ))}
          </select>
        </div>
      </label>
      <div className="block space-y-1">
        <label htmlFor={vatId} className={`block ${labelCls}`}>{t('budget.vat')}</label>
        <VatSelect
          id={vatId}
          value={value?.vatPercent}
          defaultPercent={defaultVatPercent}
          onChange={(percent) => patch({ vatPercent: percent })}
          className={`${inputCls} !w-auto`}
        />
      </div>
    </div>
  );
};
