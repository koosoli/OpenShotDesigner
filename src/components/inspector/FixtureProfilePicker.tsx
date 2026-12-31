import React, { useMemo, useState } from 'react';
import { Database, Plus, Search, Trash2, X } from 'lucide-react';
import type { LightElement } from '../../types';
import {
  fixtureBoundingVolumeLitres,
  fixtureModeById,
  fixtureProfileLinkUpdates,
  fixtureProfileSummary,
  profilesForBrand,
  refreshOflSnapshotOnline,
  searchFixtureProfiles,
} from '../../domain/fixtures';
import type { FixtureProfile, RefreshResult } from '../../domain/fixtures';
import {
  buildCustomFixtureProfile,
  deleteCustomFixtureProfile,
  upsertCustomFixtureProfile,
} from '../../domain/fixtures/customProfiles';
import { useFixtureCatalog } from './useFixtureCatalog';
import { NumberField } from './shared/NumberField';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

interface FixtureProfilePickerProps {
  light: LightElement;
  onChange: (updates: Partial<LightElement>) => void;
  isLight: boolean;
}

const CONNECTOR_LABEL_KEYS: Record<string, I18nKey> = {
  XLR5: 'inspector.5PinDMX',
  XLR3: 'inspector.3PinDMX',
  RJ45: 'inspector.rj45ArtNetSACNReady',
  OTHER: 'inspector.proprietary',
};

/**
 * Real-fixture data picker (plan §17): search the bundled offline OFL
 * snapshot plus locally authored profiles, apply one to this light, choose
 * its DMX personality, and read the technical card. One profile feeds the DMX
 * patch bay (channel footprint), power planning (explicit watts — never the
 * model name) and surfaces weight/dimensions for rigging & logistics.
 */
export const FixtureProfilePicker: React.FC<FixtureProfilePickerProps> = ({ light, onChange, isLight }) => {
  const { t, lang } = useLanguage();
  // Refresh results carry English message templates from the domain; rebuild
  // them for display only, falling back to the original text.
  const refreshMessage = (message: string): string => {
    if (lang !== 'zh') return message;
    const exact: Record<string, I18nKey> = {
      'Offline — using the stored fixture snapshot.': 'canvasShot.refreshOffline',
      'No fixture files could be downloaded; keeping the current snapshot.': 'canvasShot.refreshNoneDownloaded',
      'The sync produced no usable fixtures; keeping the current snapshot.': 'canvasShot.refreshNoUsable',
      'The fixture library did not respond in time; keeping the current snapshot.': 'canvasShot.refreshTimeout',
      'Could not reach the fixture library (network or browser policy); keeping the current snapshot.': 'canvasShot.refreshUnreachable',
    };
    if (exact[message]) return t(exact[message]);
    let m = /^Fixture data is current \((\d+) fixtures\)\.$/.exec(message);
    if (m) return t('canvasShot.refreshCurrent', { count: m[1] });
    m = /^Already up to date with the Open Fixture Library \((\d+) fixtures\)\.$/.exec(message);
    if (m) return t('canvasShot.refreshUpToDate', { count: m[1] });
    m = /^Synced (\d+) fixtures from the Open Fixture Library — (\d+) new or changed(?: \((\d+) files? could not be read\))?\.$/.exec(message);
    if (m) return t('canvasShot.refreshSynced', {
      count: m[1],
      changed: m[2],
      failed: m[3] ? t(m[3] === '1' ? 'canvasShot.refreshFailedFilesOne' : 'canvasShot.refreshFailedFilesMany', { count: m[3] }) : '',
    });
    m = /^Fixture sync failed: (.+)\. Keeping the current snapshot\.$/.exec(message);
    if (m) return t('canvasShot.refreshFailed', { detail: m[1] });
    return message;
  };
  const catalog = useFixtureCatalog();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshProgress, setRefreshProgress] = useState<{ done: number; total: number } | null>(null);
  const [refreshResult, setRefreshResult] = useState<RefreshResult | null>(null);
  const [query, setQuery] = useState('');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [draft, setDraft] = useState<{
    manufacturer: string;
    model: string;
    categories: string;
    weightKg: number | undefined;
    powerWatts: number | undefined;
    widthMm: number | undefined;
    heightMm: number | undefined;
    depthMm: number | undefined;
    modesText: string;
  }>({
    manufacturer: '',
    model: '',
    categories: '',
    weightKg: undefined,
    powerWatts: undefined,
    widthMm: undefined,
    heightMm: undefined,
    depthMm: undefined,
    modesText: '',
  });

  const allProfiles: FixtureProfile[] = catalog.profiles;

  const refreshOnline = async () => {
    setRefreshing(true);
    setRefreshResult(null);
    setRefreshProgress(null);
    try {
      setRefreshResult(
        await refreshOflSnapshotOnline({
          force: true,
          onProgress: (done, total) => setRefreshProgress({ done, total }),
        }),
      );
    } finally {
      setRefreshing(false);
      setRefreshProgress(null);
    }
  };

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return searchFixtureProfiles(allProfiles, query).slice(0, 8);
  }, [allProfiles, query]);

  const profile =
    allProfiles.find((candidate) => candidate.id === light.fixtureProfileId) ?? null;
  const mode = profile ? fixtureModeById(profile, light.fixtureModeId) : undefined;

  // With no search typed, offer the light's brand straight away so the
  // database is one click away instead of hidden behind a query.
  const brandSuggestions = useMemo(
    () => (profile || query.trim() ? [] : profilesForBrand(allProfiles, light.brand).slice(0, 6)),
    [allProfiles, light.brand, profile, query],
  );

  const applyProfile = (next: FixtureProfile, modeId?: string) => {
    onChange(fixtureProfileLinkUpdates(next, modeId));
    setQuery('');
  };

  const detachProfile = () => {
    onChange({
      fixtureProfileId: undefined,
      fixtureModeId: undefined,
      dmxModeName: undefined,
      dmxChannelCount: undefined,
    });
  };

  const saveDraft = () => {
    const built = buildCustomFixtureProfile({
      manufacturer: draft.manufacturer,
      model: draft.model,
      categories: draft.categories,
      weightKg: draft.weightKg || undefined,
      powerWatts: draft.powerWatts || undefined,
      widthMm: draft.widthMm || undefined,
      heightMm: draft.heightMm || undefined,
      depthMm: draft.depthMm || undefined,
      modesText: draft.modesText,
    });
    if (!built) return;
    upsertCustomFixtureProfile(built);
    setShowCustomForm(false);
    applyProfile(built);
  };

  const inputCls = `w-full border rounded-lg p-1.5 text-xs ${
    'bg-field text-ink border-line-strong'
  }`;
  const mutedCls = 'text-ink-muted';
  const cardCls = `rounded-lg border p-2 space-y-2 ${
    'bg-surface-sunken border-line'
  }`;

  const volumeLitres = profile ? fixtureBoundingVolumeLitres(profile) : undefined;
  const connector = profile?.portDefinitions?.[0]?.connectorType;
  const isManualSource = profile?.source?.provider === 'manual';

  return (
    <div className={cardCls}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
          <Database className="w-3.5 h-3.5 text-violet-500" /> {t('inspector.realFixtureData')}
        </span>
        <button
          onClick={() => setShowCustomForm((v) => !v)}
          title={showCustomForm ? t('inspector.closeCustomFixtureEditor') : t('inspector.authorAFixtureThatIsNotIn')}
          aria-label={showCustomForm ? t('inspector.closeCustomFixtureEditor') : t('inspector.authorAFixtureThatIsNotIn')}
          aria-expanded={showCustomForm}
          className={`p-1 rounded hover:bg-surface-muted ${mutedCls}`}
        >
          {showCustomForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
        </button>
      </div>

      {profile && (
        <p className="text-[10px]" style={{ color: isLight ? '#0369a1' : '#7dd3fc' }}>
          {t('inspector.linkedManufacturerModel', { manufacturer: profile.manufacturer, model: profile.model })}
        </p>
      )}

      {/* Search & apply */}
      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('inspector.searchManufacturerModel')}
          className={`${inputCls} !pl-7`}
          aria-label={t('inspector.searchFixtureDatabase')}
        />
        {results.length > 0 && (
          <ul className={`absolute z-20 mt-1 w-full max-h-52 overflow-y-auto custom-scrollbar rounded-lg border shadow-lg ${
            'bg-surface border-line-strong'
          }`}>
            {results.map((candidate) => (
              <li key={candidate.id}>
                <button
                  onClick={() => applyProfile(candidate)}
                  className="w-full text-left px-2 py-1.5 text-[11px] hover:bg-sky-500/15"
                >
                  <span className="font-bold">{candidate.manufacturer}</span> {candidate.model}
                  {fixtureProfileSummary(candidate) && (
                    <span className="opacity-50"> · {fixtureProfileSummary(candidate)}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {brandSuggestions.length > 0 && (
        <div className="space-y-1">
          <span className={`text-[10px] font-semibold ${mutedCls}`}>{t('inspector.brandInTheDatabase', { brand: light.brand ?? '' })}</span>
          <ul className="space-y-0.5">
            {brandSuggestions.map((candidate) => (
              <li key={candidate.id}>
                <button
                  onClick={() => applyProfile(candidate)}
                  className={`w-full text-left px-2 py-1 rounded text-[11px] flex items-center justify-between gap-2 ${
                    'hover:bg-sky-50 dark:hover:bg-sky-500/10'
                  }`}
                >
                  <span className="truncate">{candidate.model}</span>
                  <span className="opacity-50 font-mono text-[10px] flex-shrink-0">{fixtureProfileSummary(candidate)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!profile && brandSuggestions.length === 0 && !query.trim() && (
        <p className={`text-[10px] ${mutedCls}`}>
          {light.brand
            ? t('inspector.noBrandEntriesInTheSnapshotSearch', { brand: light.brand ?? '' })
            : t('inspector.pickABrandAboveOrSearchThe')}
        </p>
      )}

      {/* Mode selector for a linked profile */}
      {profile && profile.modes.length > 0 && (
        <label className="block space-y-1">
          <span className={`text-[10px] font-semibold ${mutedCls}`}>{t('inspector.dmxPersonality')}</span>
          <select
            value={mode?.id ?? ''}
            onChange={(e) => applyProfile(profile, e.target.value)}
            className={inputCls}
          >
            {profile.modes.map((m) => (
              <option key={m.id} value={m.id}>
                {t('inspector.nameCountCh', { name: m.name, count: m.channelCount })}
              </option>
            ))}
          </select>
        </label>
      )}

      {/* Technical card */}
      {profile && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
          {profile.dimensions && (profile.dimensions.widthMm || profile.dimensions.heightMm || profile.dimensions.depthMm) ? (
            <>
              <dt className={mutedCls}>{t('inspector.size')}</dt>
              <dd className="font-mono">
                {[profile.dimensions.widthMm, profile.dimensions.heightMm, profile.dimensions.depthMm]
                  .filter((v): v is number => typeof v === 'number')
                  .join(' × ')}{' '}
                mm
              </dd>
            </>
          ) : null}
          {profile.weightKg !== undefined && (
            <>
              <dt className={mutedCls}>{t('inspector.weight')}</dt>
              <dd className="font-mono">{profile.weightKg} kg</dd>
            </>
          )}
          {profile.powerWatts !== undefined && (
            <>
              <dt className={mutedCls}>{t('inspector.power')}</dt>
              <dd className="font-mono">{profile.powerWatts} W</dd>
            </>
          )}
          {volumeLitres !== undefined && (
            <>
              <dt className={mutedCls}>{t('inspector.volume')}</dt>
              <dd className="font-mono">{t('inspector.volumeLBounding', { volume: volumeLitres.toFixed(1) })}</dd>
            </>
          )}
          {connector && (
            <>
              <dt className={mutedCls}>{t('inspector.control')}</dt>
              <dd>{CONNECTOR_LABEL_KEYS[connector] ? t(CONNECTOR_LABEL_KEYS[connector]) : connector}</dd>
            </>
          )}
          <dt className={mutedCls}>{t('inspector.source')}</dt>
          <dd className="truncate" title={`${profile.source?.provider ?? t('rigging.unknown')} · ${profile.source?.license ?? ''}`}>
            {isManualSource ? t('inspector.manualEntry') : t('inspector.providerSnapshot', { provider: profile.source?.provider ?? '?' })}
            {!isManualSource && profile.source?.license ? ` · ${profile.source.license}` : ''}
          </dd>
        </dl>
      )}

      {profile && (
        <div className="flex items-center gap-1.5">
          <button
            onClick={detachProfile}
            className={`px-2 py-1 rounded-lg border text-[10px] font-bold ${
              'border-line-strong hover:bg-surface-hover'
            }`}
          >
            {t('inspector.detachProfile')}
          </button>
          {isManualSource && (
            <button
              onClick={() => {
                deleteCustomFixtureProfile(profile.id);
                            detachProfile();
              }}
              className="px-2 py-1 rounded-lg border border-rose-500/40 text-rose-500 text-[10px] font-bold flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" /> {t('inspector.deleteCustom')}
            </button>
          )}
        </div>
      )}

      {/* Custom fixture editor */}
      {showCustomForm && (
        <div className="space-y-1.5 border-t border-inherit pt-2">
          <p className={`text-[10px] ${mutedCls}`}>
            {t('inspector.authorGearThatIsNotInOFL')}
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <input value={draft.manufacturer} onChange={(e) => setDraft({ ...draft, manufacturer: e.target.value })} placeholder={t('inspector.manufacturer2')} className={inputCls} />
            <input value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} placeholder={t('inspector.model')} className={inputCls} />
            <NumberField value={draft.weightKg} onCommit={(weightKg) => setDraft({ ...draft, weightKg })} allowEmpty aria-label={t('inspector.weightKg')} placeholder={t('inspector.weightKg')} min={0} step={0.1} className={inputCls} />
            <NumberField value={draft.powerWatts} onCommit={(powerWatts) => setDraft({ ...draft, powerWatts })} allowEmpty aria-label={t('inspector.powerW')} placeholder={t('inspector.powerW')} min={0} step={1} className={inputCls} />
            <NumberField value={draft.widthMm} onCommit={(widthMm) => setDraft({ ...draft, widthMm })} allowEmpty aria-label={t('inspector.widthMm')} placeholder={t('inspector.widthMm')} min={0} className={inputCls} />
            <NumberField value={draft.heightMm} onCommit={(heightMm) => setDraft({ ...draft, heightMm })} allowEmpty aria-label={t('inspector.heightMm')} placeholder={t('inspector.heightMm')} min={0} className={inputCls} />
            <NumberField value={draft.depthMm} onCommit={(depthMm) => setDraft({ ...draft, depthMm })} allowEmpty aria-label={t('inspector.depthMm')} placeholder={t('inspector.depthMm')} min={0} className={inputCls} />
            <input value={draft.categories} onChange={(e) => setDraft({ ...draft, categories: e.target.value })} placeholder={t('inspector.categoriesComma')} className={inputCls} />
          </div>
          <textarea
            value={draft.modesText}
            onChange={(e) => setDraft({ ...draft, modesText: e.target.value })}
            placeholder={t('inspector.dmxModesOnePerLineNBasic8')}
            rows={3}
            className={`${inputCls} resize-y font-mono`}
          />
          <button
            onClick={saveDraft}
            disabled={!draft.manufacturer.trim() || !draft.model.trim()}
            className="px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-[11px] font-bold disabled:opacity-40"
          >
            {t('inspector.saveApplyToThisLight')}
          </button>
        </div>
      )}

      <div className={`text-[10px] leading-snug space-y-1 ${mutedCls}`}>
        <p>
          {t('inspector.openFixtureLibraryKindSnapshotOflFixtures', {
            kind: catalog.oflSource === 'online' ? t('inspector.liveSnapshot') : t('inspector.bundledSnapshot'),
            snapshot: catalog.manifest.snapshotId,
            ofl: catalog.counts.ofl,
            curated: catalog.counts.curated,
            custom: catalog.counts.custom > 0 ? t('inspector.countCustom', { count: catalog.counts.custom }) : '',
          })}
        </p>
        {isManualSource === false && profile?.source?.provider === 'curated' && (
          <p className="text-warn">
            {t('inspector.supplementaryProfileFiguresAreUnverifiedPlanningValues')}
          </p>
        )}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={refreshOnline}
            disabled={refreshing}
            className={`px-2 py-0.5 rounded border text-[10px] font-bold disabled:opacity-50 border-line-strong hover:bg-surface-hover`}
            title={t('inspector.syncTheNewestProfilesFromTheOpen')}
          >
            {refreshing
              ? refreshProgress && refreshProgress.total > 0
                ? t('inspector.syncingDoneTotal', { done: refreshProgress.done, total: refreshProgress.total })
                 : t('inspector.checking')
              : t('inspector.refreshFromOFL')}
          </button>
          {refreshResult && (
            <span className={refreshResult.status === 'updated' || refreshResult.status === 'unchanged' ? 'text-ok' : 'text-warn'}>
              {refreshMessage(refreshResult.message)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
