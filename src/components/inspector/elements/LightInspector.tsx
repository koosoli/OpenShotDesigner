/**
 * The light inspector: role, fixture and model, colour and intensity, beam
 * throw, badge/label colour, fixture data and DMX, plus movement waypoints.
 *
 * Lifted out of InspectorPanel.tsx, which held all thirteen element inspectors
 * in one 6,000-line switch. It reads the context directly rather than taking a
 * dozen props, because the prop list would otherwise just be a copy of the
 * context.
 */
import React, { Suspense, lazy, useId, useState } from 'react';
import { Compass, Database, Sun, Tags, Zap } from 'lucide-react';
import type { LightElement } from '../../../types';
import { useFloorPlan } from '../../../context/FloorPlanContext';
import {
  DEFAULT_FLAG_SIZE,
  FLAG_SIZE_PRESETS,
  LIGHTING_BRANDS,
  LIGHT_FIXTURES,
  LIGHT_ROLES,
} from '../../../constants/presets';
import {
  ensureHexColor,
  hexToHsv,
  hexToRgbParts,
  hsvToHex,
  kelvinToHex,
  kelvinToRgb,
  rgbToHex,
} from '../../../utils/geometry';
import {
  findProfileForModel,
  fixtureProfileLinkUpdates,
  fixtureProfileSummary,
  listBrandOptions,
  profilesForBrand,
} from '../../../domain/fixtures/brandCatalog';
import { useFixtureCatalog } from '../useFixtureCatalog';
import { createId } from '../../../domain/ids';
import { createIdbAssetStore } from '../../../domain/storage/idbAssetStore';
import { useDialogs } from '../../dialog/DialogProvider';
import { parseOption, parseOptionFrom } from '../../../domain/optionValue';
import { FresnelLightIcon } from '../../icons/ProductionIcons';
import { localizedFlagLabel, isFlagFixture } from '../../canvas/FlagFixtureIcon';
import { FixtureProfilePicker } from '../FixtureProfilePicker';
import { PillToggle, RubricSection, WaypointListEditor } from '../shared/InspectorPrimitives';
import { LightModifiersSection } from './LightModifiersSection';
import { LightBeamThrowSection } from './LightBeamThrowSection';
import { FixtureBeamAimControls } from './FixtureBeamAimControls';
import { useLanguage } from '../../../i18n/LanguageContext';
import { catalogName } from '../../../i18n/catalogDisplay';
import type { I18nKey } from '../../../i18n/dictionary';

/** Light role labels/descriptions live in constants; only their display is translated here. */
const ROLE_LABEL_KEYS: Record<string, I18nKey> = {
  "Key Light": 'inspector.keyLight',
  "Primary subject illumination source": 'inspector.primarySubjectIlluminationSource',
  "Fill Light": 'inspector.fillLight',
  "Softens shadows created by key light": 'inspector.softensShadowsCreatedByKeyLight',
  "Negative Fill / Floppy": 'inspector.negativeFillFloppy',
  "Blocks light, deepens shadows & contrast": 'inspector.blocksLightDeepensShadowsContrast',
  "Kicker / Side Light": 'inspector.kickerSideLight',
  "Highlight along side of face/body": 'inspector.highlightAlongSideOfFaceBody',
  "Backlight / Rim Light": 'inspector.backlightRimLight',
  "Separates subject from background": 'inspector.separatesSubjectFromBackground',
  "Background / Set Light": 'inspector.backgroundSetLight',
  "Illuminates set walls & props": 'inspector.illuminatesSetWallsProps',
  "Hair Light": 'inspector.hairLight',
  "Top/rear light accentuating hair detail": 'inspector.topRearLightAccentuatingHairDetail',
  "Eye Light / Catchlight": 'inspector.eyeLightCatchlight',
  "Creates reflection in subject eyes": 'inspector.createsReflectionInSubjectEyes',
  "Accent / Top Light": 'inspector.accentTopLight',
  "Highlights specific set elements": 'inspector.highlightsSpecificSetElements',
  "Practical Light": 'inspector.practicalLight',
  "Visible in-camera lamp or bulb": 'inspector.visibleInCameraLampOrBulb',
  "Bounce / Ambient": 'inspector.bounceAmbient',
  "Diffused indirect fill light": 'inspector.diffusedIndirectFillLight',
  "Unassigned": 'inspector.unassigned',
  "General production lighting": 'inspector.generalProductionLighting',
};

const DmxUniverseView = lazy(() => import('../../equipment/DmxUniverseView').then((m) => ({ default: m.DmxUniverseView })));

interface LightInspectorProps {
  light: LightElement;
  isLight: boolean;
}

const gdtfAssetStore = createIdbAssetStore();

export const LightInspector: React.FC<LightInspectorProps> = ({ light, isLight }) => {
  const { t, lang } = useLanguage();
  // Prefix for pairing each caption with its control (`htmlFor`/`id`). From
  // `useId` so two instances of this panel on screen cannot collide — the
  // captions used to be plain siblings with no `htmlFor`, which meant screen
  // readers announced every one of these inputs unlabelled.
  const fieldId = useId();
  const { activeSetup, displaySettings, updateDisplaySettings, updateElement, updateSetupMeta } =
    useFloorPlan();
  const { notice } = useDialogs();
  const fixtureProfiles = useFixtureCatalog().profiles;
  const brandOptions = React.useMemo(
    () => listBrandOptions(LIGHTING_BRANDS, fixtureProfiles),
    [fixtureProfiles],
  );
  const [dmxUniverseFixtureId, setDmxUniverseFixtureId] = useState<string | null>(null);

  const isFlag = isFlagFixture(light.fixtureType);
  const isRgbMode = !!light.rgbColor;
  const colorHex = light.rgbColor ? ensureHexColor(light.rgbColor) : kelvinToHex(light.colorTemp || 5600);
  const rgbParts = hexToRgbParts(colorHex);
  const hsvParts = hexToHsv(colorHex);

  return (
    <div className="space-y-3 pt-1">
      {!isFlag && <FixtureBeamAimControls fixture={light} isLight={isLight} />}
      {/* Rubric 1: Role, Fixture & Model */}
      <RubricSection
            persistKey="lightinspector.role-fixture-model"
        title={t('inspector.roleFixtureModel')}
        icon={<FresnelLightIcon className="w-3.5 h-3.5 text-warn" />}
        badge={
          light.lightRole && light.lightRole !== 'unassigned' ? (
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-warn font-bold uppercase truncate max-w-[100px]">
              {(() => { const role = LIGHT_ROLES.find((r) => r.value === light.lightRole); return role ? t(ROLE_LABEL_KEYS[role.label]) : light.lightRole; })()}
            </span>
          ) : undefined
        }
        defaultOpen={true}
        isLight={isLight}
      >
        {/* Light Function / Role */}
        <div>
          <label htmlFor={`${fieldId}-light-function-role`} className="opacity-60 block mb-1 font-semibold">{t('inspector.lightFunctionRole')}</label>
          <select id={`${fieldId}-light-function-role`}
            value={light.lightRole || 'unassigned'}
            onChange={(e) =>
              updateElement(light.id, {
                lightRole: parseOptionFrom(
                  LIGHT_ROLES,
                  e.target.value,
                  light.lightRole || 'unassigned',
                ),
              })
            }
            className={`w-full border rounded-lg p-2 font-medium ${
              'bg-field text-ink border-line-strong'
            }`}
          >
            {LIGHT_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {t(ROLE_LABEL_KEYS[r.label])} ({t(ROLE_LABEL_KEYS[r.description])})
              </option>
            ))}
          </select>

          {/* Role Tag Color Customizer */}
          {light.lightRole && light.lightRole !== 'unassigned' && (() => {
            const beamHex = isFlag
              ? '#ffffff'
              : (light.rgbColor ? ensureHexColor(light.rgbColor) : kelvinToHex(light.colorTemp || 5600));
            const isAuto = !light.roleColor;
            const activeRoleColor = light.roleColor ? ensureHexColor(light.roleColor) : beamHex;

            return (
              <div className={`mt-2 p-2 rounded-xl border space-y-1.5 bg-surface-sunken border-line`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-50">
                    {t('inspector.roleTagColor')}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateElement(light.id, { roleColor: undefined })}
                    className={`px-2 py-0.5 text-[10px] font-semibold rounded-md border transition-all ${
                      isAuto
                        ? 'bg-accent text-white border-sky-500 shadow-sm'
                        : isLight
                        ? 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                        : 'bg-slate-900 text-slate-400 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {t('inspector.autoBeamColor')}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/20 shadow-sm flex-shrink-0"
                      style={{ backgroundColor: activeRoleColor }}
                    />
                    <span className="text-xs font-mono font-bold truncate">
                      {isAuto ? t('inspector.auto') : light.roleColor}
                    </span>
                    {isAuto && (
                      <span className="text-[10px] opacity-60 truncate">
                        {t('inspector.matchesValue', { value: isFlag ? t('inspector.white') : (light.colorTemp > 0 ? `${light.colorTemp}K` : 'RGB') })}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label
                      className={`relative w-6 h-6 rounded-md border cursor-pointer overflow-hidden ${
                        'border-line-strong'
                      }`}
                      title={t('inspector.pickCustomColorForThisRoleTag')}
                    >
                      <input
                        aria-label={t('inspector.pickCustomColorForThisRoleTag')}
                        type="color"
                        value={ensureHexColor(activeRoleColor, '#f59e0b')}
                        onChange={(e) => updateElement(light.id, { roleColor: e.target.value })}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                      <span
                        className="absolute inset-0.5 rounded border border-black/10"
                        style={{ backgroundColor: activeRoleColor }}
                      />
                    </label>
                  </div>
                </div>

                {/* Quick Swatches */}
                <div className="flex items-center gap-1.5 pt-1 border-t border-slate-200 dark:border-slate-800/60">
                  <span className="text-[10px] opacity-50">{t('inspector.custom2')}</span>
                  {[
                    { color: '#ffffff', label: t('inspector.white2') },
                    { color: '#f59e0b', label: t('inspector.amber') },
                    { color: '#38bdf8', label: t('inspector.sky') },
                    { color: '#10b981', label: t('inspector.emerald') },
                    { color: '#a855f7', label: t('inspector.purple') },
                    { color: '#ec4899', label: t('inspector.pink') },
                    { color: '#94a3b8', label: t('inspector.slate') },
                  ].map((s) => (
                    <button
                      key={s.color}
                      type="button"
                      title={s.label}
                      aria-label={s.label}
                      onClick={() => updateElement(light.id, { roleColor: s.color })}
                      aria-pressed={light.roleColor?.toLowerCase() === s.color.toLowerCase()}
                      className={`w-4 h-4 rounded-full border transition-transform hover:scale-110 ${
                        light.roleColor?.toLowerCase() === s.color.toLowerCase()
                          ? 'ring-2 ring-sky-500 scale-110'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: s.color }}
                    />
                  ))}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Fixture Type */}
        <div>
          <label htmlFor={`${fieldId}-fixture-model-type`} className="opacity-60 block mb-1 font-semibold">{t('inspector.fixtureModelType')}</label>
          <select id={`${fieldId}-fixture-model-type`}
            value={light.fixtureType}
            onChange={(e) => {
              const fix = LIGHT_FIXTURES.find((f) => f.type === e.target.value);
              const flag = !!fix?.isFlag;
              const defaultName = !light.brand && !light.fixtureModel ? (fix?.name || 'Light') : light.name;
              updateElement(light.id, {
                fixtureType: parseOption(
                  LIGHT_FIXTURES.map((f) => f.type),
                  e.target.value,
                  light.fixtureType,
                ),
                name: defaultName,
                beamAngle: flag ? 0 : fix?.defaultBeam ?? light.beamAngle,
                colorTemp: flag ? 0 : fix?.defaultTemp ?? (light.colorTemp || 5600),
                rgbColor: undefined,
                ...(flag
                  ? { flagSize: light.flagSize || DEFAULT_FLAG_SIZE }
                  : {}),
              });
            }}
            className={`w-full border rounded-lg p-2 ${
              'bg-field text-ink border-line-strong'
            }`}
          >
            {LIGHT_FIXTURES.map((f) => (
              <option key={f.type} value={f.type}>
                {catalogName(t, lang, 'fixture', f.type, f.name)}
              </option>
            ))}
          </select>
        </div>

        {/* Brand & Model Designation */}
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={`${fieldId}-brand`} className="opacity-60 block mb-1 font-semibold">{t('inspector.brand')}</label>
              <select id={`${fieldId}-brand`}
                value={light.brand || ''}
                onChange={(e) => {
                  const brand = e.target.value;
                  const fix = LIGHT_FIXTURES.find((f) => f.type === light.fixtureType);
                  if (!brand) {
                    updateElement(light.id, {
                      brand: undefined,
                      fixtureModel: undefined,
                      name: fix?.name || 'Light',
                    });
                    return;
                  }
                  const newName = `${brand} ${fix?.name || 'Light'}`.trim();
                  updateElement(light.id, { brand, fixtureModel: undefined, name: newName });
                }}
                className={`w-full border rounded-lg p-2 ${
                  'bg-field text-ink border-line-strong'
                }`}
              >
                <option value="">{t('inspector.noBrandGeneric')}</option>
                <optgroup label={t('inspector.presets')}>
                  {brandOptions.filter((b) => b.preset).map((b) => (
                    <option key={b.brand} value={b.brand}>
                      {b.brand}{b.profileCount > 0 ? ` · ${t('inspector.countInDatabase', { count: b.profileCount })}` : ''}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t('inspector.fixtureDatabaseOFL')}>
                  {brandOptions.filter((b) => !b.preset).map((b) => (
                    <option key={b.brand} value={b.brand}>
                      {b.brand} · {b.profileCount}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <span className="opacity-60 block mb-1 font-semibold">{t('inspector.model2')}</span>
              {(() => {
                const brandObj = LIGHTING_BRANDS.find((b) => b.brand === light.brand);
                const models = brandObj?.models || [];
                const dbProfiles = profilesForBrand(fixtureProfiles, light.brand);
                const linked = dbProfiles.find((p) => p.id === light.fixtureProfileId);
                const isCustom = !linked && !!light.fixtureModel && !models.includes(light.fixtureModel);
                const value = linked ? `profile:${linked.id}` : isCustom ? '__custom__' : (light.fixtureModel || '');
                const clearLink = {
                  fixtureProfileId: undefined,
                  fixtureModeId: undefined,
                  dmxModeName: undefined,
                  dmxChannelCount: undefined,
                };

                return (
                  <select
                    value={value}
                    onChange={(e) => {
                      const val = e.target.value;
                      const fix = LIGHT_FIXTURES.find((f) => f.type === light.fixtureType);
                      if (val.startsWith('profile:')) {
                        const profile = dbProfiles.find((p) => `profile:${p.id}` === val);
                        if (!profile) return;
                        const link = fixtureProfileLinkUpdates(profile);
                        updateElement(light.id, { ...link, name: `${link.brand} ${link.fixtureModel}`.trim() });
                      } else if (val === '__custom__') {
                        updateElement(light.id, { ...clearLink, fixtureModel: light.fixtureModel || 'Custom Model' });
                      } else if (!val) {
                        const newName = light.brand ? `${light.brand} ${fix?.name || 'Light'}` : (fix?.name || 'Light');
                        updateElement(light.id, { ...clearLink, fixtureModel: undefined, name: newName });
                      } else {
                        // Preset name: link the database profile when one clearly matches,
                        // so watts / weight / DMX come from measured data, never guessed.
                        const match = findProfileForModel(fixtureProfiles, light.brand, val);
                        const newName = light.brand ? `${light.brand} ${val}`.trim() : val;
                        updateElement(light.id, {
                          ...(match ? fixtureProfileLinkUpdates(match) : clearLink),
                          fixtureModel: val,
                          name: newName,
                        });
                      }
                    }}
                    className={`w-full border rounded-lg p-2 ${
                      'bg-field text-ink border-line-strong'
                    }`}
                  >
                    <option value="">{t('inspector.selectAModel')}</option>
                    {models.length > 0 && (
                      <optgroup label={t('inspector.presets')}>
                        {models.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {dbProfiles.length > 0 && (
                      <optgroup label={t('inspector.fixtureDatabaseRealWattsWeightDMX')}>
                        {dbProfiles.map((p) => {
                          const summary = fixtureProfileSummary(p);
                          return (
                            <option key={p.id} value={`profile:${p.id}`}>
                              {p.model}{summary ? ` (${summary})` : ''}
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                    <option value="__custom__">{t('inspector.customModelName')}</option>
                  </select>
                );
              })()}
            </div>
          </div>
          {light.fixtureProfileId && (
            <p className="text-[10px]" style={{ color: isLight ? '#0369a1' : '#7dd3fc' }}>
              {t('inspector.linkedToFixtureDatabasePowerWeightSize')}
            </p>
          )}

          {/* Custom Model Name Input Field */}
          {(() => {
            const brandObj = LIGHTING_BRANDS.find((b) => b.brand === light.brand);
            const models = brandObj?.models || [];
            const isCustom = !models.includes(light.fixtureModel || '');
            if ((!isCustom && !light.brand) || light.fixtureProfileId) return null;

            return (
              <div>
                <label htmlFor={`${fieldId}-custom-model-unit-name`} className="opacity-60 block mb-1 text-[11px]">{t('inspector.customModelUnitName')}</label>                        <input id={`${fieldId}-custom-model-unit-name`}
                  type="text"
                  value={light.fixtureModel || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const fix = LIGHT_FIXTURES.find((f) => f.type === light.fixtureType);
                    const newName = val
                      ? (light.brand ? `${light.brand} ${val}`.trim() : val)
                      : (light.brand ? `${light.brand} ${fix?.name || 'Light'}` : (fix?.name || 'Light'));
                    updateElement(light.id, { fixtureModel: val || undefined, name: newName });
                  }}
                  placeholder={t('inspector.eGLS600dProCustomUnit')}
                  className={`w-full border rounded-lg p-2 text-xs ${
                    'bg-field text-ink border-line-strong'
                  }`}
                />
              </div>
            );
          })()}

          {/* Quick Model Presets pills */}
          {light.brand && (() => {
            const models = LIGHTING_BRANDS.find((b) => b.brand === light.brand)?.models || [];
            if (models.length === 0) return null;
            return (
              <div>
                <span className="text-[10px] opacity-60 block mb-1 font-medium">{t('inspector.quickPresets')}</span>
                <div className="flex flex-wrap gap-1">
                  {models.slice(0, 8).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        const newName = `${light.brand} ${m}`.trim();
                        const match = findProfileForModel(fixtureProfiles, light.brand, m);
                        updateElement(light.id, {
                          ...(match
                            ? fixtureProfileLinkUpdates(match)
                            : { fixtureProfileId: undefined, fixtureModeId: undefined, dmxModeName: undefined, dmxChannelCount: undefined }),
                          fixtureModel: m,
                          name: newName,
                        });
                      }}
                      className={`px-2 py-0.5 text-[10px] rounded border transition-colors ${
                        light.fixtureModel === m
                          ? 'bg-accent text-white border-sky-500 font-semibold'
                          : isLight
                          ? 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>

        {isFlag && (
          /* ---------- C-STAND FLAG CONTROLS ---------- */
          <div className="space-y-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
            <div>
              <span id={`${fieldId}-flag-fabric-size-group`} className="opacity-60 block mb-1">{t('inspector.flagFabricSize')}</span>
              <div role="group" aria-labelledby={`${fieldId}-flag-fabric-size-group`} className="grid grid-cols-4 gap-1">
                {FLAG_SIZE_PRESETS.map((s) => (
                  <button
                    key={s.value}
                    onClick={() =>
                      updateElement(light.id, {
                        flagSize: s.value as LightElement['flagSize'],
                      })
                    }
                    title={s.label}
                    className={`py-1.5 text-[10px] font-mono rounded border transition-colors ${
                      (light.flagSize || DEFAULT_FLAG_SIZE) === s.value
                        ? 'bg-slate-950 text-white border-slate-500'
                        : isLight
                        ? 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
                        : 'bg-slate-900 text-slate-400 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {light.fixtureType === 'flag_net' && (
              <div>
                <span id={`${fieldId}-net-density-light-cut-group`} className="opacity-60 block mb-1">{t('inspector.netDensityLightCut')}</span>
                <div role="group" aria-labelledby={`${fieldId}-net-density-light-cut-group`} className="grid grid-cols-2 gap-1">
                  <button
                    onClick={() => updateElement(light.id, { netValue: 'single' })}
                    className={`py-1.5 text-[10px] font-semibold rounded border transition-colors ${
                      (light.netValue || 'single') === 'single'
                        ? 'bg-accent text-white border-sky-500'
                        : isLight
                        ? 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
                        : 'bg-slate-900 text-slate-400 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {t('inspector.singleNetStop')}
                  </button>
                  <button
                    onClick={() => updateElement(light.id, { netValue: 'double' })}
                    className={`py-1.5 text-[10px] font-semibold rounded border transition-colors ${
                      light.netValue === 'double'
                        ? 'bg-accent text-white border-sky-500'
                        : isLight
                        ? 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
                        : 'bg-slate-900 text-slate-400 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {t('inspector.doubleNet1Stop')}
                  </button>
                </div>
              </div>
            )}

            {light.fixtureType === 'flag_shutter' && (
              <div>
                <label className="opacity-60 block mb-1">
                  {t('inspector.shutterCutDegrees', { degrees: Math.round(light.shutterCutDeg ?? 35) })}
                </label>
                <input
                  type="range"
                  min={0}
                  max={85}
                  step={1}
                  value={Math.round(light.shutterCutDeg ?? 35)}
                  onChange={(e) =>
                    updateElement(light.id, { shutterCutDeg: Number(e.target.value) })
                  }
                  className="w-full accent-sky-500"
                />
                <p className="opacity-50 text-[10px] mt-0.5">
                  {t('inspector.0DoorsFoldedFlatAgainstTheFace')}
                </p>
              </div>
            )}

            <div className={`text-[10px] rounded-lg border p-2.5 leading-relaxed ${
              'bg-surface-sunken text-ink-muted border-line'
            }`}>
              <strong className="text-ink-soft">
                {localizedFlagLabel(light, t)}
              </strong>
              {light.fixtureType === 'flag_solid' || light.fixtureType === 'c_stand_flag'
                ? t('inspector.blocksRemovesLightNegativeFill')
                : light.fixtureType === 'flag_silk'
                ? t('inspector.softensDiffusesTheLightPassingThroughIt')
                : light.fixtureType === 'flag_net'
                ? t('inspector.reducesIntensityInAWashWithoutChanging')
                : light.fixtureType === 'flag_cucoloris'
                ? t('inspector.throwsADappledBrokenUpShadowPattern')
                : light.fixtureType === 'flag_branchaloris'
                ? t('inspector.aBranchOnAGripArmBreaks')
                : light.fixtureType === 'flag_shutter'
                ? t('inspector.barnDoorsFramingShuttersThatCutSpill')
                : t('inspector.shapesLightWithALongBladeKicks')}
              {' '}{t('inspector.flagsDoNotEmitLightSoThey')}
            </div>
          </div>
        )}
      </RubricSection>

      {!isFlag && (
        <>
          {/* Rubric 2: Color Temperature & Intensity */}
          <RubricSection
            persistKey="lightinspector.color-intensity"
            title={t('inspector.colorIntensity')}
            icon={<Sun className="w-3.5 h-3.5 text-warn" />}
            badge={
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-warn font-bold">
                {isRgbMode ? colorHex : `${light.colorTemp || 5600}K`} · {light.intensity}%
              </span>
            }
            defaultOpen={false}
            isLight={isLight}
          >
            {/* Color Mode Selector */}
            <div>
              <span id={`${fieldId}-color-mode-group`} className="opacity-60 block mb-1 font-semibold">{t('inspector.colorMode')}</span>
              <div role="group" aria-labelledby={`${fieldId}-color-mode-group`} className="grid grid-cols-2 gap-1.5 mb-2">
                <button
                  type="button"
                  onClick={() => updateElement(light.id, { rgbColor: undefined, colorTemp: light.colorTemp || 5600 })}
                  style={
                    !isRgbMode
                      ? {
                          backgroundColor: kelvinToRgb(light.colorTemp || 5600),
                          color: '#0f172a',
                          borderColor: '#f59e0b',
                        }
                      : undefined
                  }
                  className={`py-1.5 text-xs font-bold rounded-lg border transition-all shadow-sm ${
                    !isRgbMode
                      ? 'ring-2 ring-amber-400/40'
                      : isLight
                      ? 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                      : 'bg-slate-900 text-slate-400 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  {t('inspector.kelvinCCTWhite')}
                </button>
                <button
                  type="button"
                  onClick={() => updateElement(light.id, { rgbColor: light.rgbColor || colorHex, colorTemp: 0 })}
                  style={
                    isRgbMode
                      ? {
                          backgroundColor: colorHex,
                          color: '#ffffff',
                          borderColor: colorHex,
                          textShadow: '0 1px 3px rgba(0,0,0,0.9)',
                        }
                      : undefined
                  }
                  className={`py-1.5 text-xs font-bold rounded-lg border transition-all shadow-sm ${
                    isRgbMode
                      ? 'ring-2 ring-white/40'
                      : isLight
                      ? 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                      : 'bg-slate-900 text-slate-400 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  {t('inspector.rgbHSVColor')}
                </button>
              </div>
            </div>

            {!isRgbMode ? (
              /* ---------- KELVIN CCT MODE (DEFAULT) ---------- */
              <div className="space-y-2">
                <div className="flex justify-between text-xs mb-1">
                  <span className="opacity-60">{t('view.colorTemp')}</span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/20 inline-block shadow-sm"
                      style={{ backgroundColor: kelvinToRgb(light.colorTemp || 5600) }}
                    />
                    <span className="font-mono text-warn font-bold">
                      {light.colorTemp || 5600}K
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1 mb-2">
                  {[2700, 3200, 4500, 5600].map((k) => {
                    const kColor = kelvinToRgb(k);
                    const isSelected = light.colorTemp === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => updateElement(light.id, { colorTemp: k, rgbColor: undefined })}
                        style={isSelected ? { backgroundColor: kColor, color: '#0f172a', borderColor: '#f59e0b' } : undefined}
                        className={`py-1 text-[10px] font-mono rounded border flex items-center justify-center gap-1 transition-all ${
                          isSelected
                            ? 'font-bold shadow-sm ring-1 ring-amber-400'
                            : isLight
                            ? 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-900'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full border border-black/20"
                          style={{ backgroundColor: kColor }}
                        />
                        <span>{k}K</span>
                      </button>
                    );
                  })}
                </div>
                <input
                  type="range"
                  min={2000}
                  max={7000}
                  step={100}
                  value={light.colorTemp || 5600}
                  onChange={(e) => updateElement(light.id, { colorTemp: Number(e.target.value), rgbColor: undefined })}
                  style={{
                    accentColor: kelvinToRgb(light.colorTemp || 5600),
                  }}
                  className="w-full cursor-pointer h-2 rounded-lg"
                />
              </div>
            ) : (
              /* ---------- RGB / HSV FULL COLOR MODE ---------- */
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="opacity-60 font-semibold">{t('inspector.rgbHSVColor')}</span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-3 h-3 rounded-full border border-white/20 shadow-sm"
                      style={{ backgroundColor: colorHex }}
                    />
                    <span className="font-mono font-bold uppercase" style={{ color: colorHex }}>
                      {colorHex}
                    </span>
                  </div>
                </div>
                <input
                  type="color"
                  value={ensureHexColor(colorHex, '#ff0055')}
                  onChange={(e) =>
                    updateElement(light.id, { rgbColor: e.target.value, colorTemp: 0 })
                  }
                  className="w-full h-8 cursor-pointer rounded border bg-transparent"
                />
                {/* RGB values with color-coded sliders */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['R', rgbParts.r, 255, '#ef4444', 'text-red-500'],
                      ['G', rgbParts.g, 255, '#22c55e', 'text-green-500'],
                      ['B', rgbParts.b, 255, '#3b82f6', 'text-blue-500'],
                    ] as const
                  ).map(([label, val, max, accent, textClass]) => (
                    <label key={label} className="block">
                      <span className={`block text-[10px] font-bold opacity-80 mb-0.5 ${textClass}`}>
                        {label} {val}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={max}
                        value={val}
                        style={{ accentColor: accent }}
                        onChange={(e) =>
                          updateElement(light.id, {
                            rgbColor: rgbToHex(
                              label === 'R' ? Number(e.target.value) : rgbParts.r,
                              label === 'G' ? Number(e.target.value) : rgbParts.g,
                              label === 'B' ? Number(e.target.value) : rgbParts.b
                            ),
                            colorTemp: 0,
                          })
                        }
                        className="w-full cursor-pointer h-2 rounded-lg"
                      />
                    </label>
                  ))}
                </div>
                {/* HSV values with color-coded sliders */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['H', hsvParts.h, 360, hsvToHex(hsvParts.h, 100, 100), 'text-fuchsia-400'],
                      ['S', hsvParts.s, 100, colorHex, 'text-cyan-400'],
                      ['V', hsvParts.v, 100, colorHex, 'text-amber-400'],
                    ] as const
                  ).map(([label, val, max, accent, textClass]) => (
                    <label key={label} className="block">
                      <span className={`block text-[10px] font-bold opacity-80 mb-0.5 ${textClass}`}>
                        {label} {val}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={max}
                        value={val}
                        style={{ accentColor: accent }}
                        onChange={(e) =>
                          updateElement(light.id, {
                            rgbColor: hsvToHex(
                              label === 'H' ? Number(e.target.value) : hsvParts.h,
                              label === 'S' ? Number(e.target.value) : hsvParts.s,
                              label === 'V' ? Number(e.target.value) : hsvParts.v
                            ),
                            colorTemp: 0,
                          })
                        }
                        className="w-full cursor-pointer h-2 rounded-lg"
                      />
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => updateElement(light.id, { rgbColor: undefined, colorTemp: 5600 })}
                  className={`w-full py-1 text-xs rounded border text-slate-400 hover:text-white transition-colors ${
                    'border-line-strong hover:bg-surface-hover'
                  }`}
                >
                  {t('inspector.removeRGBColorResetToKelvinWhite')}
                </button>
              </div>
            )}

            {/* Light Intensity */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="opacity-60">{t('inspector.intensityDimmer')}</span>
                <span className="font-mono font-bold">{light.intensity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={light.intensity}
                onChange={(e) => updateElement(light.id, { intensity: Number(e.target.value) })}
                style={{ accentColor: isRgbMode ? colorHex : kelvinToRgb(light.colorTemp || 5600) }}
                className="w-full cursor-pointer h-2 rounded-lg"
              />
            </div>

            {/* Per-light beam visibility */}
            <div>
              <div className="grid grid-cols-1 gap-2">
                <PillToggle
                  on={light.beamVisible !== false}
                  onClick={() => updateElement(light.id, { beamVisible: light.beamVisible === false })}
                  label={t('inspector.lightBeam')}
                  isLight={isLight}
                />
              </div>
            </div>
          </RubricSection>

          <LightModifiersSection light={light} isLight={isLight} />

          <LightBeamThrowSection light={light} isLight={isLight} />
        </>
      )}

      {/* Rubric 4: Floorplan Badge & Custom Label Color */}
      <RubricSection
            persistKey="lightinspector.badge-info-label-color"
        title={t('inspector.badgeInfoLabelColor')}
        icon={<Tags className="w-3.5 h-3.5 text-purple-500" />}
        defaultOpen={false}
        isLight={isLight}
      >
        {/* Floor Plan Label Toggles */}
        <div className="space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider opacity-50 block mb-1">
            {t('inspector.floorplanBadgeInfo')}
          </span>
          <div className="grid grid-cols-2 gap-1">
            <PillToggle
              on={displaySettings.showLightRoleLabels !== false}
              onClick={() => updateDisplaySettings({ showLightRoleLabels: !(displaySettings.showLightRoleLabels !== false) })}
              label={t('inspector.roleKeyFill')}
              isLight={isLight}
            />
            <PillToggle
              on={displaySettings.showLightNameLabels !== false}
              onClick={() => updateDisplaySettings({ showLightNameLabels: !(displaySettings.showLightNameLabels !== false) })}
              label={t('inspector.nameModel')}
              isLight={isLight}
            />
            <PillToggle
              on={displaySettings.showLightKelvinLabels === true}
              onClick={() => updateDisplaySettings({ showLightKelvinLabels: !(displaySettings.showLightKelvinLabels === true) })}
              label={t('inspector.colorTempK')}
              isLight={isLight}
            />
            <PillToggle
              on={displaySettings.showLightIntensityLabels === true}
              onClick={() => updateDisplaySettings({ showLightIntensityLabels: !(displaySettings.showLightIntensityLabels === true) })}
              label={t('view.dimLevel')}
              isLight={isLight}
            />
          </div>
        </div>

        {/* Per-fixture Label Color */}
        {(() => {
          const beamHex = isFlag
            ? '#ffffff'
            : (light.rgbColor ? ensureHexColor(light.rgbColor) : kelvinToHex(light.colorTemp || 5600));
          const isAuto = !light.labelColor;

          return (
            <div className={`mt-2 p-2 rounded-xl border space-y-2 bg-surface-sunken border-line`}>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-50">
                  {t('inspector.fixtureLabelColor')}
                </span>
                <button
                  type="button"
                  onClick={() => updateElement(light.id, { labelColor: undefined })}
                  className={`px-2 py-0.5 text-[10px] font-semibold rounded-md border transition-all ${
                    isAuto
                      ? 'bg-accent text-white border-sky-500 shadow-sm'
                      : isLight
                      ? 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                      : 'bg-slate-900 text-slate-400 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  {t('inspector.autoBeamColor')}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20 shadow-sm flex-shrink-0"
                    style={{ backgroundColor: light.labelColor ? ensureHexColor(light.labelColor) : beamHex }}
                  />
                  <span className="text-xs font-mono font-bold truncate">
                    {isAuto ? t('inspector.auto') : light.labelColor}
                  </span>
                  {isAuto && (
                    <span className="text-[10px] opacity-60 truncate">
                      {t('inspector.matchesValue', { value: isFlag ? t('inspector.white') : (light.colorTemp > 0 ? `${light.colorTemp}K` : 'RGB') })}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <label
                    className={`relative w-6 h-6 rounded-md border cursor-pointer overflow-hidden ${
                      'border-line-strong'
                    }`}
                    title={t('inspector.pickCustomLabelColor')}
                  >
                    <input
                      aria-label={t('inspector.pickCustomLabelColor')}
                      type="color"
                      value={ensureHexColor(light.labelColor || beamHex, '#ffffff')}
                      onChange={(e) => updateElement(light.id, { labelColor: e.target.value })}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    <span
                      className="absolute inset-0.5 rounded border border-black/10"
                      style={{ backgroundColor: light.labelColor ? ensureHexColor(light.labelColor) : beamHex }}
                    />
                  </label>
                </div>
              </div>

              {/* Quick Swatches */}
              <div className="flex items-center gap-1.5 pt-1 border-t border-slate-200 dark:border-slate-800/60">
                <span className="text-[10px] opacity-50">{t('inspector.custom2')}</span>
                {[
                  { color: '#ffffff', label: t('inspector.white2') },
                  { color: '#f59e0b', label: t('inspector.amber') },
                  { color: '#38bdf8', label: t('inspector.sky') },
                  { color: '#10b981', label: t('inspector.emerald') },
                  { color: '#ec4899', label: t('inspector.pink') },
                  { color: '#94a3b8', label: t('inspector.slate') },
                ].map((s) => (
                  <button
                    key={s.color}
                    type="button"
                    title={s.label}
                    aria-label={s.label}
                    onClick={() => updateElement(light.id, { labelColor: s.color })}
                    aria-pressed={light.labelColor?.toLowerCase() === s.color.toLowerCase()}
                    className={`w-4 h-4 rounded-full border transition-transform hover:scale-110 ${
                      light.labelColor?.toLowerCase() === s.color.toLowerCase()
                        ? 'ring-2 ring-sky-500 scale-110'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: s.color }}
                  />
                ))}
              </div>
            </div>
          );
        })()}
      </RubricSection>

      {/* Real fixture data (OFL snapshot + custom profiles) */}
      <RubricSection
            persistKey="lightinspector.fixture-data-dmx-modes"
        title={t('inspector.fixtureDataDMXModes')}
        icon={<Database className="w-3.5 h-3.5 text-violet-500" />}
        defaultOpen={false}
        isLight={isLight}
      >
        <FixtureProfilePicker
          light={light}
          isLight={isLight}
          onChange={(updates) => updateElement(light.id, updates)}
        />
        <div className={`mt-3 rounded-lg border p-2.5 border-line bg-surface-sunken`}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-wide">{t('inspector.mvrGDTFResource')}</div>
              <div className="text-[10px] opacity-60 truncate">
                {light.gdtfFileName || t('inspector.noRealGdtfArchiveAttached')}
              </div>
            </div>
            {light.gdtfAssetId && (
              <button
                type="button"
                onClick={() => updateElement(light.id, { gdtfAssetId: undefined, gdtfFileName: undefined })}
                className="text-[10px] font-bold text-rose-500 hover:text-rose-400"
              >
                {t('inspector.remove')}
              </button>
            )}
          </div>
          <label className="mt-2 min-h-[32px] px-2.5 rounded border border-violet-500/50 bg-violet-500/10 text-violet-500 text-[10px] font-bold flex items-center justify-center cursor-pointer hover:bg-violet-500/20">
            {light.gdtfAssetId ? t('inspector.replaceGDTFFile') : t('inspector.attachGDTFFile')}
            <input
              type="file"
              accept=".gdtf,application/zip"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                if (!file.name.toLowerCase().endsWith('.gdtf')) {
                  void notice({ title: t('inspector.invalidGDTFFile'), message: t('inspector.pleaseChooseARealGdtfArchive') });
                  return;
                }
                void import('../../../domain/technical/mvrExport')
                  .then(({ validateGdtfArchive }) => validateGdtfArchive(file))
                  .then(() => gdtfAssetStore.put(file, { source: `GDTF: ${file.name}` }, `gdtf:${light.id}`))
                  .then((ref) => updateElement(light.id, { gdtfAssetId: ref.id, gdtfFileName: file.name }))
                  .catch((error: unknown) => {
                    void notice({ title: t('inspector.gdtfCouldNotBeStored'), message: error instanceof Error ? error.message : t('inspector.theGDTFFileCouldNotBeStored') });
                  });
              }}
            />
          </label>
          <p className="text-[10px] opacity-50 mt-1.5 leading-snug">
            {t('inspector.mvrEmbedsThisExactArchiveSetThe')}
          </p>
        </div>
      </RubricSection>

      {/* DMX-512 Control Patch */}
      <RubricSection
            persistKey="lightinspector.dmx-512-control"
        title={t('inspector.dmx512Control')}
        icon={<Zap className="w-3.5 h-3.5 text-yellow-500" />}
        defaultOpen={light.dmxUniverse || light.dmxAddress ? true : false}
        isLight={isLight}
      >
        {!isFlagFixture(light.fixtureType) ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor={`${fieldId}-universe`} className="opacity-60 block mb-1">{t('inspector.universe')}</label>
                <input id={`${fieldId}-universe`}
                  type="number"
                  min={1}
                  value={light.dmxUniverse ?? ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '') updateElement(light.id, { dmxUniverse: undefined });
                    else updateElement(light.id, { dmxUniverse: Math.max(1, Math.floor(Number(v))) });
                  }}
                  placeholder="1"
                  className={`w-full border rounded p-1.5 font-mono text-xs bg-field text-ink border-line-strong`}
                />
              </div>
              <div>
                <label htmlFor={`${fieldId}-start-address-1-512`} className="opacity-60 block mb-1">{t('inspector.startAddress1512')}</label>
                <input id={`${fieldId}-start-address-1-512`}
                  type="number"
                  min={1}
                  max={512}
                  value={light.dmxAddress ?? ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '') updateElement(light.id, { dmxAddress: undefined });
                    else updateElement(light.id, { dmxAddress: Math.max(1, Math.min(512, Number(v))) });
                  }}
                  placeholder="001"
                  className={`w-full border rounded p-1.5 font-mono text-xs bg-field text-ink border-line-strong`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor={`${fieldId}-fixture-mode`} className="opacity-60 block mb-1">{t('inspector.fixtureMode')}</label>
                <input id={`${fieldId}-fixture-mode`}
                  type="text"
                  value={light.dmxModeName ?? ''}
                  onChange={(e) => updateElement(light.id, { dmxModeName: e.target.value || undefined })}
                  placeholder={t('inspector.eGRGBW16Bit')}
                  className={`w-full border rounded p-1.5 text-xs bg-field text-ink border-line-strong`}
                />
              </div>
              <div>
                <label htmlFor={`${fieldId}-mode-footprint-channels`} className="opacity-60 block mb-1">{t('inspector.modeFootprintChannels')}</label>
                <input id={`${fieldId}-mode-footprint-channels`}
                  type="number"
                  min={1}
                  max={512}
                  value={light.dmxChannelCount ?? ''}
                  onChange={(e) => {
                    const value = e.target.value;
                    updateElement(light.id, { dmxChannelCount: value === '' ? undefined : Math.max(1, Math.min(512, Number(value))) });
                  }}
                  placeholder={t('inspector.required')}
                  className={`w-full border rounded p-1.5 font-mono text-xs bg-field text-ink border-line-strong`}
                />
              </div>
            </div>

            {light.dmxUniverse && light.dmxAddress && light.dmxChannelCount ? (
              <div className="text-[11px] rounded-lg px-2.5 py-2 border bg-yellow-950/40 border-yellow-800/50 text-yellow-300 font-mono flex items-center justify-between">
                <span>
                  U{light.dmxUniverse}:{String(light.dmxAddress).padStart(3, '0')}
                  <span className="opacity-60">
                    {' '}{t('inspector.countchRangeFromTo', { count: light.dmxChannelCount, from: light.dmxAddress, to: light.dmxAddress + light.dmxChannelCount - 1 })}
                  </span>
                </span>
                <span className="opacity-70">{t('inspector.patched')}</span>
              </div>
            ) : (
              <p className="text-[10px] opacity-60 leading-snug">
                {t('inspector.setTheRealFixtureModeFootprintPlus')}
              </p>
            )}
            <button
              type="button"
              onClick={() => setDmxUniverseFixtureId(light.id)}
              className="w-full min-h-[36px] rounded-lg border border-amber-500/60 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-black flex items-center justify-center gap-1.5 transition-colors"
            >
              <Zap className="w-3.5 h-3.5" />
              {t('inspector.openDMXPatchBay')}
            </button>
            {dmxUniverseFixtureId === light.id && (
              <Suspense fallback={null}>
                <DmxUniverseView
                  focusFixtureId={light.id}
                  onClose={() => setDmxUniverseFixtureId(null)}
                />
              </Suspense>
            )}
          </>
        ) : (
          <p className="text-[10px] opacity-60 leading-snug">
            {isFlagFixture(light.fixtureType) ? t('inspector.flagsGripModifiersAreNotDMXControlled') : ''}
          </p>
        )}
      </RubricSection>

      {/* Waypoints & Movement: followspots, practicals on a dolly, and
          event rigs that reposition between numbers. Same beats and
          editor as actors, cameras and props. */}
      {(() => {
        const nextBeat = Math.max(2, ...(light.path || []).map((wp) => wp.beat + 1));
        const handleAddLightWp = () => {
          const existingPath = light.path || [];
          const lastPoint = existingPath.length > 0
            ? existingPath[existingPath.length - 1]
            : { x: light.x, y: light.y, rotation: light.rotation || 0 };
          const angleRad = ((lastPoint.rotation || 0) * Math.PI) / 180;
          const offsetDist = 60;
          updateElement(light.id, {
            path: [
              ...existingPath,
              {
                id: createId('wp'),
                x: Math.round(lastPoint.x + Math.cos(angleRad) * offsetDist),
                y: Math.round(lastPoint.y + Math.sin(angleRad) * offsetDist),
                rotation: lastPoint.rotation || 0,
                beat: nextBeat,
              },
            ],
          } as Partial<LightElement>);
          if (nextBeat > (activeSetup.totalBeats || 1)) {
            updateSetupMeta({ totalBeats: nextBeat });
          }
        };

        return (
          <RubricSection
            persistKey="lightinspector.waypoints-trajectory"
            title={t('inspector.waypointsTrajectory')}
            icon={<Compass className="w-3.5 h-3.5 text-warn" />}
            defaultOpen={(light.path || []).length > 0}
            isLight={isLight}
            headerRight={
              <button
                type="button"
                title={t('inspector.addMovementWaypointBeatBeat', { beat: nextBeat })}
                onClick={handleAddLightWp}
                className="px-2 py-0.5 text-[10px] font-bold rounded bg-amber-600 hover:bg-amber-700 active:scale-95 text-white transition-all cursor-pointer select-none"
              >
                {t('inspector.waypoint')}
              </button>
            }
          >
            <button
              type="button"
              onClick={handleAddLightWp}
              className={`w-full py-2 border rounded-lg text-xs font-semibold cursor-pointer select-none active:scale-[0.98] transition-transform ${
                'bg-amber-50 dark:bg-slate-800 text-warn border-amber-300 dark:border-slate-700 hover:bg-amber-100 dark:hover:bg-slate-700'
              }`}
            >
              {t('inspector.addLightWaypointBeatBeat', { beat: nextBeat })}
            </button>

            <WaypointListEditor
              elementId={light.id}
              path={light.path || []}
              baseRotation={light.rotation}
              accentClass="text-warn"
              isLight={isLight}
            />
          </RubricSection>
        );
      })()}
    </div>
  );
};
