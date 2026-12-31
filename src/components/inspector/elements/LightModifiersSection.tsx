import React, { useState } from 'react';
import { Gauge, Plus, Trash2, WandSparkles } from 'lucide-react';
import type { LightElement } from '../../../types';
import { useFloorPlan } from '../../../context/FloorPlanContext';
import { createId, IdPrefixes } from '../../../domain/ids';
import {
  LIGHT_MODIFIER_DEFINITIONS,
  calculateIlluminance,
  footCandlesToLux,
  getLightModifierDefinition,
  luxToFootCandles,
  type LightModifier,
  type LightModifierKind,
  type LightPhotometricReference,
} from '../../../domain/lighting';
import { convertLength } from '../../../domain/units';
import { RubricSection } from '../shared/InspectorPrimitives';
import { NumberField } from '../shared/NumberField';
import { useLanguage } from '../../../i18n/LanguageContext';
import { photometricWarning } from '../../../i18n/catalogDisplay';

interface LightModifiersSectionProps {
  light: LightElement;
  isLight: boolean;
}

export const LightModifiersSection: React.FC<LightModifiersSectionProps> = ({ light, isLight }) => {
  const { t, lang } = useLanguage();
  const { activeSetup, displaySettings, updateElement } = useFloorPlan();
  const [newKind, setNewKind] = useState<LightModifierKind>('softbox');
  const [referenceUnit, setReferenceUnit] = useState<'lux' | 'fc'>('lux');
  const [targetDistance, setTargetDistance] = useState(1);
  const modifiers = light.modifiers ?? [];
  const reference = light.photometricReference;
  const planUnit = activeSetup.gridSettings.unit;
  const fieldClass = `w-full border rounded-lg p-1.5 text-xs ${
    'bg-field text-ink border-line-strong'
  }`;

  const patchModifier = (id: string, patch: Partial<LightModifier>) => {
    updateElement(light.id, { modifiers: modifiers.map((modifier) => modifier.id === id ? { ...modifier, ...patch } : modifier) });
  };
  const patchReference = (patch: Partial<LightPhotometricReference>) => {
    const base: LightPhotometricReference = reference ?? {
      illuminanceLux: 1000,
      distanceMm: 1000,
      referenceIntensityPercent: 100,
      modifierBasis: 'current_modifier_stack',
      sourceKind: 'manual',
    };
    updateElement(light.id, { photometricReference: { ...base, ...patch } });
  };
  const calculation = calculateIlluminance(
    reference,
    convertLength(targetDistance, planUnit, 'mm'),
    light.intensity,
    modifiers,
  );

  return (
    <>
      <RubricSection
            persistKey="lightmodifierssection.modifiers-accessories"
        title={t('inspector.modifiersAccessories')}
        icon={<WandSparkles className="w-3.5 h-3.5 text-violet-500" />}
        badge={modifiers.filter((modifier) => modifier.enabled).length > 0 ? (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-500 font-bold">
            {t('inspector.countActive', { count: modifiers.filter((modifier) => modifier.enabled).length })}
          </span>
        ) : undefined}
        defaultOpen={false}
        isLight={isLight}
      >
        <div className="flex gap-1.5">
          <select value={newKind} onChange={(event) => setNewKind(event.target.value as LightModifierKind)} className={fieldClass}>
            {LIGHT_MODIFIER_DEFINITIONS.map((definition) => (
              <option key={definition.kind} value={definition.kind}>{definition.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const definition = getLightModifierDefinition(newKind);
              if (!definition) return;
              updateElement(light.id, {
                modifiers: [...modifiers, {
                  id: createId(IdPrefixes.lightModifier),
                  kind: newKind,
                  symbolId: definition.symbolId,
                  enabled: true,
                }],
              });
            }}
            className="min-w-[72px] rounded-lg bg-accent hover:bg-accent-hover text-white text-[10px] font-bold flex items-center justify-center gap-1"
          >
            <Plus className="w-3 h-3" /> {t('inspector.add')}
          </button>
        </div>

        {modifiers.length === 0 ? (
          <p className="text-[10px] opacity-60 leading-relaxed">{t('inspector.addTheRealAccessoryStackEachEnabled')}</p>
        ) : modifiers.map((modifier) => {
          const definition = getLightModifierDefinition(modifier.kind);
          const label = definition?.label ?? modifier.label ?? t('inspector.unknownModifierKind', { kind: modifier.kind });
          return (
            <div key={modifier.id} className={`rounded-lg border p-2 space-y-2 border-line bg-surface-sunken`}>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={modifier.enabled}
                  onChange={(event) => patchModifier(modifier.id, { enabled: event.target.checked })}
                  aria-label={t('inspector.enableLabel', { label })}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold">{label}</div>
                  <div className="text-[10px] opacity-55">
                    {definition?.description ?? t('inspector.keptWithoutInferredOpticalProperties')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateElement(light.id, { modifiers: modifiers.filter((candidate) => candidate.id !== modifier.id) })}
                  aria-label={t('inspector.removeLabel', { label })}
                  className="p-1 rounded text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] opacity-70">
                  {t('inspector.effectiveBeamAngle')}
                  <NumberField
                    allowEmpty clamp={false}
                    min={1} max={360} placeholder={t('inspector.unknown')}
                    value={modifier.beamAngleDeg}
                    onCommit={(beamAngleDeg) =>
                      patchModifier(modifier.id, {
                        beamAngleDeg: beamAngleDeg !== undefined && beamAngleDeg > 0 ? beamAngleDeg : undefined,
                      })
                    }
                    className={fieldClass}
                  />
                </label>
                <label className="text-[10px] opacity-70">
                  {t('inspector.transmission')}
                  <NumberField
                    allowEmpty clamp={false}
                    min={0.1} max={100} placeholder={t('inspector.unknown')}
                    value={modifier.transmissionPercent}
                    onCommit={(transmissionPercent) =>
                      patchModifier(modifier.id, {
                        transmissionPercent:
                          transmissionPercent !== undefined && transmissionPercent > 0
                            ? transmissionPercent
                            : undefined,
                      })
                    }
                    className={fieldClass}
                  />
                </label>
              </div>
              {modifier.kind === 'gel' && (
                <label className="text-[10px] opacity-70 flex items-center justify-between gap-2">
                  {t('inspector.gelColour')}
                  <input type="color" value={modifier.colorHex ?? '#ff8a00'} onChange={(event) => patchModifier(modifier.id, { colorHex: event.target.value })} />
                </label>
              )}
            </div>
          );
        })}
        <p className="text-[10px] opacity-55 leading-relaxed">{t('inspector.beamAngleAndTransmissionStayUnknownUntil')}</p>
      </RubricSection>

      <RubricSection
            persistKey="lightmodifierssection.photometric-calculator"
        title={t('inspector.photometricCalculator')}
        icon={<Gauge className="w-3.5 h-3.5 text-cyan-500" />}
        badge={reference ? <span className="text-[10px] font-mono text-cyan-500 font-bold">{t('inspector.sourceSET')}</span> : undefined}
        defaultOpen={false}
        isLight={isLight}
      >
        <div className="grid grid-cols-[1fr_auto] gap-1.5">
          <label className="text-[10px] opacity-70">
            {t('inspector.referenceIlluminance')}
            <NumberField
              clamp={false} validate={(value) => value > 0}
              min={0} placeholder={t('inspector.required')}
              value={reference ? (referenceUnit === 'lux' ? reference.illuminanceLux : Number(luxToFootCandles(reference.illuminanceLux).toFixed(2))) : undefined}
              onCommit={(value) =>
                patchReference({ illuminanceLux: referenceUnit === 'lux' ? value : footCandlesToLux(value) })
              }
              className={fieldClass}
            />
          </label>
          <label className="text-[10px] opacity-70">
            {t('inspector.unit')}
            <select value={referenceUnit} onChange={(event) => setReferenceUnit(event.target.value as 'lux' | 'fc')} className={fieldClass}>
              <option value="lux">lux</option><option value="fc">fc</option>
            </select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[10px] opacity-70">
            {t('inspector.referenceDistanceUnit', { unit: planUnit })}
            <NumberField
              clamp={false} validate={(value) => value > 0}
              min={0} step={0.1} placeholder={t('inspector.required')}
              value={reference ? Number(convertLength(reference.distanceMm, 'mm', planUnit).toFixed(2)) : undefined}
              onCommit={(value) => patchReference({ distanceMm: convertLength(value, planUnit, 'mm') })}
              className={fieldClass}
            />
          </label>
          <label className="text-[10px] opacity-70">
            {t('inspector.referenceDimmer')}
            <NumberField
              clamp={false} validate={(value) => value > 0}
              min={1} max={100}
              value={reference?.referenceIntensityPercent ?? 100}
              onCommit={(referenceIntensityPercent) => patchReference({ referenceIntensityPercent })}
              className={fieldClass}
            />
          </label>
        </div>
        <label className="text-[10px] opacity-70 block">
          {t('inspector.referenceIncludes')}
          <select value={reference?.modifierBasis ?? 'current_modifier_stack'} onChange={(event) => patchReference({ modifierBasis: event.target.value as LightPhotometricReference['modifierBasis'] })} className={fieldClass}>
            <option value="current_modifier_stack">{t('inspector.currentModifierStack')}</option>
            <option value="bare_fixture">{t('inspector.bareFixtureApplyEnteredTransmission')}</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[10px] opacity-70">
            {t('inspector.sourceType')}
            <select value={reference?.sourceKind ?? 'manual'} onChange={(event) => patchReference({ sourceKind: event.target.value as LightPhotometricReference['sourceKind'] })} className={fieldClass}>
              <option value="manual">{t('inspector.manual')}</option><option value="manufacturer">{t('inspector.manufacturer')}</option><option value="measured">{t('inspector.measured')}</option>
            </select>
          </label>
          <label className="text-[10px] opacity-70">
            {t('inspector.sourceTestLabel')}
            <input value={reference?.sourceLabel ?? ''} placeholder={t('inspector.optional')} onChange={(event) => patchReference({ sourceLabel: event.target.value || undefined })} className={fieldClass} />
          </label>
        </div>
        <label className="text-[10px] opacity-70 block">
          {t('inspector.sourceURL')}
          <input type="url" value={reference?.sourceUrl ?? ''} placeholder={t('inspector.optional')} onChange={(event) => patchReference({ sourceUrl: event.target.value || undefined })} className={fieldClass} />
        </label>

        <div className={`rounded-lg border p-2.5 space-y-1 border-cyan-200 dark:border-cyan-900 bg-cyan-50 dark:bg-cyan-950/30`}>
          <div className="flex items-end gap-2">
            <label className="text-[10px] opacity-70 flex-1">
              {t('inspector.calculateAtUnit', { unit: planUnit })}
              <NumberField clamp={false} validate={(value) => value > 0} min={0.1} step={0.1} value={targetDistance} onCommit={setTargetDistance} className={fieldClass} />
            </label>
            <div className="text-right pb-1">
              <div className="text-sm font-black text-cyan-700 dark:text-cyan-400">{calculation.lux === null ? t('inspector.unknown') : `${Math.round(calculation.lux)} lux`}</div>
              {calculation.footCandles !== null && <div className="text-[10px] font-mono opacity-65">{calculation.footCandles.toFixed(1)} fc</div>}
            </div>
          </div>
          {calculation.warnings.map((warning) => <p key={warning} className="text-[10px] opacity-60">{photometricWarning(t, lang, warning)}</p>)}
        </div>

        <button
          type="button"
          disabled={!reference}
          onClick={() => updateElement(light.id, { photometricOverlayVisible: light.photometricOverlayVisible !== true })}
          className={`w-full py-2 rounded-lg border text-[10px] font-bold ${
            !reference ? 'opacity-40 cursor-not-allowed' : light.photometricOverlayVisible ? 'bg-cyan-700 text-white border-cyan-500' : 'bg-field border-line-strong'
          }`}
        >
          {light.photometricOverlayVisible ? t('inspector.hideConePhotometricLabels') : t('inspector.showPhotometricLabelsInLightCone')}
        </button>
        {light.photometricOverlayVisible && (!displaySettings.showLightBeams || light.beamVisible === false) && (
          <p className="text-[10px] text-warn">{t('inspector.turnOnLightBeamsAndThisFixture')}</p>
        )}
        <p className="text-[10px] opacity-55 leading-relaxed">{t('inspector.planningEstimateOnlyInverseSquareCalculationsAnd')}</p>
      </RubricSection>
    </>
  );
};
