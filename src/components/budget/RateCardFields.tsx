import React, { useId, useState } from 'react';
import { RATE_BASIS_LABELS, VAT_PRESETS } from '../../domain/budget';
import type { RateBasis, RateCard } from '../../domain/budget';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';
import { NumberField } from '../inspector/shared/NumberField';

/** Display labels for the domain's VAT preset wording; unknown labels pass through. */
const VAT_RATE_LABEL_KEYS: Record<string, I18nKey> = {
  Standard: 'budget.vatRateLabel.standard',
  Intermediate: 'budget.vatRateLabel.intermediate',
  Reduced: 'budget.vatRateLabel.reduced',
  'Super-reduced': 'budget.vatRateLabel.superReduced',
  Accommodation: 'budget.vatRateLabel.accommodation',
  'No VAT': 'budget.vatRateLabel.noVat',
};

interface VatSelectProps {
  /** Absent = the production default. */
  value: number | undefined;
  defaultPercent: number;
  onChange: (percent: number | undefined) => void;
  className: string;
  ariaLabel?: string;
  /** Lets a caption label the select with htmlFor. */
  id?: string;
}

const CUSTOM = '__custom__';
const DEFAULT = '__default__';

/**
 * A VAT rate picker that knows the rates a production meets — Luxembourg's
 * four, the neighbours', and none — but never refuses a number it has not
 * heard of. "Default" means the project setting, so changing that setting
 * changes every rate that did not pin its own.
 */
export const VatSelect: React.FC<VatSelectProps> = ({ value, defaultPercent, onChange, className, ariaLabel, id }) => {
  const { t } = useLanguage();
  const known = VAT_PRESETS.some((preset) => preset.rates.some((rate) => rate.percent === value));
  const [custom, setCustom] = useState(value !== undefined && !known);
  const selected = value === undefined ? DEFAULT : custom || !known ? CUSTOM : String(value);
  return (
    <div className="flex items-center gap-1">
      <select
        id={id}
        value={selected}
        aria-label={ariaLabel ?? t('budget.vatRate')}
        onChange={(event) => {
          const next = event.target.value;
          if (next === DEFAULT) {
            setCustom(false);
            onChange(undefined);
          } else if (next === CUSTOM) {
            setCustom(true);
            onChange(value ?? defaultPercent);
          } else {
            setCustom(false);
            onChange(Number(next));
          }
        }}
        className={className}
      >
        <option value={DEFAULT}>{t('budget.vatDefault', { percent: defaultPercent })}</option>
        {VAT_PRESETS.map((preset) => (
          <optgroup key={preset.code} label={t(`budget.vatCountry.${preset.code === '—' ? 'exempt' : preset.code.toLowerCase()}` as I18nKey)}>
            {preset.rates.map((rate) => (
              <option key={`${preset.code}-${rate.percent}-${rate.label}`} value={String(rate.percent)}>
                {rate.percent}% · {VAT_RATE_LABEL_KEYS[rate.label] ? t(VAT_RATE_LABEL_KEYS[rate.label]) : rate.label}
              </option>
            ))}
          </optgroup>
        ))}
        <option value={CUSTOM}>{t('budget.otherEllipsis')}</option>
      </select>
      {selected === CUSTOM && (
        <NumberField
          min={0}
          max={100}
          step={0.1}
          live
          value={value}
          aria-label={t('budget.customVatPercent')}
          onCommit={(percent) => onChange(percent)}
          className={`${className} !w-16`}
        />
      )}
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
