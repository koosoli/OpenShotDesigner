/**
 * Locations panel (plan §4.1, §13).
 *
 * CRUD for canonical Location entities plus the master-plan indicator per
 * location (§13): a location can designate one scene setup as its reusable
 * master plan. Jumping switches to that setup; copying master elements is a
 * detach-style snapshot (§13.1) offered from the Inspector, not here.
 */
import { PanelHeader } from '../common/PanelHeader';
import { EmptyState } from '../common/EmptyState';
import { ScoutIcon } from '../icons/ProductionIcons';
import React, { useMemo, useState } from 'react';
import { ExternalLink, MapPin, Navigation, Plus, Trash2, Crosshair, X } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { createId } from '../../domain/ids';
import {
  geocodeLocation,
  locationMapLinkUrl,
  systemMapLinkUrl,
  locationOsmLinkUrl,
  locationPoint,
  locationQuery,
  reverseGeocode,
} from '../../domain/locations';
import type { LocationType } from '../../domain/locations';
import { LOCATION_TYPE_LABELS as TYPE_LABELS } from '../../domain/locations/scoutFields';
import { machineTimeZone, supportedTimeZones } from '../../domain/sun';
import { buildUsageIndex, usagesFor } from '../../domain/usage';
import { UsageList } from '../common/UsageList';
import { OsmMiniMap } from './OsmMiniMap';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';
import { buildPdfFilename, createLocationReportPdf } from '../../utils/pdf';
import { fromLocationReportProject } from '../../utils/pdf/locationReportData';
import { bytesToBlob, downloadBlob } from '../../utils/download';
import { removeLocationCommand, setLocationsCommand } from '../../domain/commands';
import type { Location } from '../../domain/locations';
import { parseSceneHeading } from '../../domain/script/logic';
import { LocationScoutSection, SCOUT_STATUS } from './LocationScoutSection';
import { LocationSummary, LOCATION_TYPE_LABEL_KEYS } from './LocationSummary';
import { useLanguage } from '../../i18n/LanguageContext';

const LOCATION_TYPES: LocationType[] = ['location', 'studio', 'stage', 'venue', 'arena', 'outdoor', 'other'];

/** Domain geocode failure messages, localised for display; unknown text passes through. */
const localiseGeocodeMessage = (
  t: ReturnType<typeof useLanguage>['t'],
  message: string | undefined,
): string | undefined => {
  if (!message) return message;
  const http = message.match(/^Lookup failed \(HTTP (\d+)\)\.$/);
  if (http) return t('shell.locations.lookupFailedHttp', { status: http[1] });
  if (message === 'Lookup timed out — check your connection.') return t('shell.locations.lookupTimedOut');
  if (message === 'Lookup unavailable — check your connection.') return t('shell.locations.lookupUnavailable');
  return message;
};

/**
 * The zones this browser can offer, read once. Engines without
 * `Intl.supportedValuesOf` return nothing and the field becomes a text input —
 * better than a short hand-written list that would omit the shoot's own zone.
 */
const TIME_ZONES = supportedTimeZones();

/** What the times fall back to when a location declares no zone of its own. */
const MACHINE_TIME_ZONE = machineTimeZone();

export const LocationsPanel: React.FC = () => {
  const { t } = useLanguage();
  const { project, runCommand, setActiveSetupId } = useFloorPlan();
  const { theme, setActiveRightTab } = useWorkspaceUI();
  const isLight = theme === 'light';

  const locations = useMemo(() => project.locations ?? [], [project.locations]);
  const people = useMemo(() => project.people ?? [], [project.people]);
  const usageIndex = useMemo(() => buildUsageIndex(project), [project]);
  // Slugline locations, offered when marking a place as a candidate for a set.
  const setNames = useMemo(
    () => [...new Set((project.scriptScenes ?? []).map((scene) => parseSceneHeading(scene.heading).location?.trim()).filter((name): name is string => !!name))].sort(),
    [project.scriptScenes],
  );

  /** Link / unlink a contact to a location (people stay canonical, rule 37). */
  const toggleContact = (loc: { id: string; contactIds?: string[] }, personId: string) => {
    const current = loc.contactIds ?? [];
    const next = current.includes(personId) ? current.filter((id) => id !== personId) : [...current, personId];
    runCommand(
      setLocationsCommand,
      {
        update: (previous) =>
          previous.map((candidate) =>
            candidate.id === loc.id ? { ...candidate, contactIds: next } : candidate,
          ),
        description: 'Update location contacts',
      },
      { domain: 'project' },
    );
  };

  /** setup id that is the declared master plan for each location id. */
  const masterSetupByLocation = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    for (const s of project.setups) {
      if (s.masterPlanForLocationId && !map.has(s.masterPlanForLocationId)) {
        map.set(s.masterPlanForLocationId, { id: s.id, name: s.name });
      }
    }
    return map;
  }, [project.setups]);

  /** Setups referencing a location via the semantic link (§4.13). */
  const setupsUsingLocation = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of project.setups) {
      if (s.locationId) map.set(s.locationId, (map.get(s.locationId) ?? 0) + 1);
    }
    return map;
  }, [project.setups]);

  // New-location form state (session-only UI state — rule 38).
  const [newName, setNewName] = useState('');
  const [search, setSearch] = useState('');
  // Keep the result set stable while a matching name, address or status is being edited.
  const [results, setResults] = useState<Set<string> | null>(null);
  const matches = search.trim() && results ? locations.filter(loc => results.has(loc.id)) : locations;
  function searchLocations(value: string) {
    setSearch(value);
    const query = value.trim().toLowerCase();
    setResults(query ? new Set(locations.filter(loc => [
      loc.name, loc.address, TYPE_LABELS[loc.type], loc.scout?.status && SCOUT_STATUS[loc.scout.status].label,
    ].some(text => text?.toLowerCase().includes(query))).map(loc => loc.id)) : null);
  }
  const [newType, setNewType] = useState<LocationType>('location');
  /** Per-location geocode session state (rule 38: never persisted). */
  const [geocodingId, setGeocodingId] = useState<string | null>(null);
  const [geocodeMessage, setGeocodeMessage] = useState<{ id: string; text: string } | null>(null);

  const addLocation = () => {
    const location = {
      id: createId('loc'),
      name: newName.trim() || t('shell.locations.newNamed', { type: t(LOCATION_TYPE_LABEL_KEYS[newType]).toLowerCase() }),
      type: newType,
      referenceAssetIds: [],
    };
    runCommand(
      setLocationsCommand,
      { update: (previous) => [...previous, location], description: `Add ${location.name || 'location'}` },
      { domain: 'project' },
    );
    setNewName('');
    setSearch('');
    setNewType('location');
  };

  /**
   * Patch one location from the LATEST project state. Geocoding callers reach
   * this after an await, where the render-time `locations` array is stale —
   * building the patch from `prev` keeps edits made during the request.
   */
  const updateLocation = (id: string, updates: Partial<{ name: string; type: LocationType; address?: string; parentLocationId?: string; notes?: string; lat?: number; lng?: number; timeZone?: string }>) => {
    runCommand(
      setLocationsCommand,
      {
        update: (previous) => previous.map((l) => (l.id === id ? { ...l, ...updates } : l)),
        description: 'Edit location',
      },
      { domain: 'project' },
    );
  };

  /** Replace one location from its latest state (scouting edits). */
  const updateLocationWith = (id: string, update: (location: Location) => Location) => {
    runCommand(
      setLocationsCommand,
      {
        update: (previous) => previous.map((l) => (l.id === id ? update(l) : l)),
        description: 'Edit location scout',
      },
      { domain: 'project' },
    );
  };

  /** Resolve the location's address (or name) into a map pin via OSM Nominatim. */
  const locateOnMap = async (loc: { id: string; name: string; address?: string }) => {
    if (geocodingId) return;
    setGeocodeMessage(null);
    setGeocodingId(loc.id);
    try {
      const result = await geocodeLocation(locationQuery(loc));
      switch (result.status) {
        case 'ok':
          updateLocation(loc.id, { lat: result.point.lat, lng: result.point.lng });
          setGeocodeMessage({ id: loc.id, text: t('locations.pinPlaced') });
          break;
        case 'not_found':
          setGeocodeMessage({ id: loc.id, text: t('locations.noMatchRetry') });
          break;
        case 'unavailable':
          setGeocodeMessage({ id: loc.id, text: localiseGeocodeMessage(t, result.message) ?? result.message });
          break;
      }
    } finally {
      setGeocodingId(null);
    }
  };

  /**
   * A pin dropped on the map fills in the address (reverse geocoding) unless
   * the user already typed one; "Use pin address" overwrites on demand.
   */
  const pickPin = async (loc: { id: string; address?: string }, picked: { lat: number; lng: number }, overwrite = false) => {
    updateLocation(loc.id, { lat: picked.lat, lng: picked.lng });
    if (loc.address && !overwrite) {
      setGeocodeMessage({ id: loc.id, text: t('locations.pinMoved') });
      return;
    }
    setGeocodingId(loc.id);
    setGeocodeMessage({ id: loc.id, text: t('locations.lookingUpAddress') });
    try {
      const result = await reverseGeocode(picked);
      if (result.status === 'ok') {
        updateLocation(loc.id, { lat: picked.lat, lng: picked.lng, address: result.address });
        setGeocodeMessage({ id: loc.id, text: t('locations.addressFromPinDone') });
      } else {
        setGeocodeMessage({ id: loc.id, text: result.status === 'not_found' ? t('locations.pinNoAddress') : localiseGeocodeMessage(t, result.message) ?? t('locations.addressLookupUnavailable') });
      }
    } finally {
      setGeocodingId(null);
    }
  };

  /**
   * Delete a location: child locations are re-parented to top level and every
   * semantic link (setup.locationId / masterPlanForLocationId, §4.13) is
   * cleared so no dangling references remain.
   */
  const deleteLocation = (id: string) => {
    runCommand(removeLocationCommand, { locationId: id }, { domain: 'project' });
  };

  const jumpToMasterPlan = (setupId: string) => {
    setActiveSetupId(setupId);
    setActiveRightTab('shots');
  };

  const exportPdf = async () => {
    const bytes = await createLocationReportPdf({ productionTitle: project.title, ...await fromLocationReportProject(project) });
    downloadBlob(bytesToBlob(bytes, 'application/pdf'), buildPdfFilename({ production: project.title, document: 'locations' }));
  };

  // --- Shared styles (LogisticsPanel/PowerPanel conventions) ---
  const cardClass = 'bg-surface border-line';
  const subCardClass = 'bg-surface-sunken border-line';
  const mutedText = 'text-ink-muted';
  const headingText = 'text-ink-soft';
  const inputClass = `min-h-[36px] px-2 py-1 rounded-lg border text-xs w-full transition-colors ${
    isLight
      ? 'bg-white border-slate-300 text-slate-800 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500'
      : 'bg-slate-950 border-slate-700 text-slate-100 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500'
  }`;
  const iconBtnClass = `flex items-center justify-center min-w-[36px] min-h-[36px] rounded-lg transition-colors flex-shrink-0 ${
    'text-ink-muted hover:text-ink hover:bg-surface-hover'
  }`;
  const primaryBtnClass = `flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-semibold transition-colors flex-shrink-0 disabled:opacity-40 ${
    'bg-accent text-white hover:bg-accent-hover'
  }`;
  const secondaryBtnClass = `flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors flex-shrink-0 disabled:opacity-40 ${
    isLight
      ? 'border-slate-300 text-slate-700 hover:bg-slate-200/70'
      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
  }`;

  return (
    <div className={`h-full overflow-y-auto p-3 space-y-3 select-none bg-surface`}>
      <PanelHeader
        icon={<MapPin />}
        title={t('locations.title')}
        count={locations.length}
        subtitle={t('locations.subtitle')}
        actions={<PdfExportButton onClick={() => { void exportPdf(); }} title={t('locations.pdfTitle')} />}
      />

      {/* New location */}
      <div className="flex items-center gap-2 flex-wrap bg-surface-sunken border border-line rounded-xl p-3">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') addLocation();
          }}
          placeholder={t('locations.newName')}
          aria-label={t('locations.newName')}
          className={`${inputClass} flex-1 min-w-[140px]`}
        />
        <select
          value={newType}
          onChange={(e) => setNewType(e.target.value as LocationType)}
          aria-label={t('locations.newType')}
          className={`${inputClass} !w-auto`}
        >
          {LOCATION_TYPES.map((type) => (
            <option key={type} value={type}>{t(LOCATION_TYPE_LABEL_KEYS[type])}</option>
          ))}
        </select>
        <button onClick={addLocation} title={t('locations.addLocation')} aria-label={t('locations.addLocation')} className={primaryBtnClass}>
          <Plus className="w-3.5 h-3.5" />
          {t('locations.add')}
        </button>
      </div>

      {locations.length === 0 && (
        <EmptyState
          icon={<ScoutIcon className="w-5 h-5" />}
          title={t('locations.noneYet')}
          action={{ label: t('locations.addALocation'), onClick: addLocation, icon: <Plus className="w-3.5 h-3.5" /> }}
        >
          {t('locations.noneYetHint')}
        </EmptyState>
      )}

      {locations.length > 0 && (
        <div className="flex gap-2 items-center text-xs text-ink-muted">
          <input type="search" aria-label={t('locations.searchLocations')} placeholder={t('locations.searchPlaceholder')}
            className={`${inputClass} flex-1 min-w-0`} value={search} onChange={e => searchLocations(e.target.value)} />
          <span role="status">{t('locations.matchCount', { shown: matches.length, total: locations.length })}</span>
          {search && <button className="p-2 text-accent-ink font-semibold" onClick={() => setSearch('')}>{t('locations.clear')}</button>}
        </div>
      )}
      {locations.length > 0 && !matches.length && <p className="text-sm text-ink-muted">{t('locations.noMatching')}</p>}
      <ul className="space-y-2">
        {matches.map((loc) => {
          const master = masterSetupByLocation.get(loc.id);
          const usageCount = setupsUsingLocation.get(loc.id) ?? 0;
          return (
            <li key={loc.id}>
              <details className={`group rounded-xl border ${cardClass}`}>
                <LocationSummary location={loc} scenes={usageCount} />
                <div className={`p-2.5 pt-2 border-t space-y-2 border-line-strong`}>
              <div className="flex items-center gap-1.5 flex-wrap">
                <MapPin className={`w-3.5 h-3.5 flex-shrink-0 text-ink-subtle`} />
                <input
                  value={loc.name}
                  onChange={(e) => updateLocation(loc.id, { name: e.target.value })}
                  placeholder={t('locations.namePlaceholder')}
                  aria-label={t('locations.nameFor', { name: loc.name })}
                  className={`${inputClass} flex-1 min-w-[120px] font-semibold`}
                />
                <select
                  value={loc.type}
                  onChange={(e) => updateLocation(loc.id, { type: e.target.value as LocationType })}
                  aria-label={t('locations.typeFor', { name: loc.name })}
                  className={`${inputClass} !w-auto`}
                >
                  {LOCATION_TYPES.map((type) => (
                    <option key={type} value={type}>{t(LOCATION_TYPE_LABEL_KEYS[type])}</option>
                  ))}
                </select>
                <button
                  onClick={() => deleteLocation(loc.id)}
                  title={t('locations.deleteNamed', { name: loc.name })}
                  aria-label={t('locations.deleteNamed', { name: loc.name })}
                  className={`${iconBtnClass} hover:!text-red-500`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 @2xl/workspace:grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className={`text-[10px] font-medium ${mutedText}`}>{t('locations.address')}</span>
                  <input
                    value={loc.address ?? ''}
                    onChange={(e) => updateLocation(loc.id, { address: e.target.value || undefined })}
                    placeholder={t('locations.addressPlaceholder')}
                    aria-label={t('locations.addressFor', { name: loc.name })}
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={`text-[10px] font-medium ${mutedText}`}>{t('locations.parent')}</span>
                  <select
                    value={loc.parentLocationId ?? ''}
                    onChange={(e) => updateLocation(loc.id, { parentLocationId: e.target.value || undefined })}
                    aria-label={t('locations.parentFor', { name: loc.name })}
                    className={inputClass}
                  >
                    <option value="">{t('locations.noneTopLevel')}</option>
                    {locations.filter((l) => l.id !== loc.id).map((l) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                </label>
                {/* Time zone (plan §37): the sun times on a call sheet are the
                    unit's wall clock, not the producer's. Left unset they stay
                    in this machine's zone, which is what they always were. */}
                <label className="flex flex-col gap-1">
                  <span className={`text-[10px] font-medium ${mutedText}`}>{t('locations.timeZone')}</span>
                  {TIME_ZONES.length > 0 ? (
                    <select
                      value={loc.timeZone ?? ''}
                      onChange={(e) => updateLocation(loc.id, { timeZone: e.target.value || undefined })}
                      aria-label={t('locations.timeZoneFor', { name: loc.name })}
                      className={inputClass}
                    >
                      <option value="">{t('locations.thisMachineZone', { zone: MACHINE_TIME_ZONE })}</option>
                      {/* A zone stored by another browser that this one does not
                          know still has to be selectable, or opening the panel
                          would quietly discard it. */}
                      {loc.timeZone && !TIME_ZONES.includes(loc.timeZone) && (
                        <option value={loc.timeZone}>{t('locations.zoneNotRecognised', { zone: loc.timeZone })}</option>
                      )}
                      {TIME_ZONES.map((zone) => (
                        <option key={zone} value={zone}>{zone}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={loc.timeZone ?? ''}
                      onChange={(e) => updateLocation(loc.id, { timeZone: e.target.value.trim() || undefined })}
                      placeholder={MACHINE_TIME_ZONE}
                      aria-label={t('locations.timeZoneFor', { name: loc.name })}
                      className={inputClass}
                    />
                  )}
                </label>
              </div>

              {/* Map (OpenStreetMap default — keyless, standalone-safe; Google Maps link-out) */}
              {(() => {
                const point = locationPoint(loc);
                return (
                  <div className={`rounded-lg border p-2 space-y-2 ${subCardClass}`}>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Navigation className={`w-3 h-3 flex-shrink-0 ${point ? 'text-ok' : 'text-slate-400'}`} />
                      <span className={`text-[10px] font-medium flex-1 min-w-0 ${mutedText}`}>
                        {point ? t('locations.pinnedAt', { lat: loc.lat?.toFixed(5) ?? '', lng: loc.lng?.toFixed(5) ?? '' }) : t('locations.noPinYet')}
                      </span>
                      <button
                        onClick={() => locateOnMap(loc)}
                        disabled={geocodingId === loc.id}
                        title={t('locations.findOnMapTitle')}
                        aria-label={t('locations.findNamedOnMap', { name: loc.name })}
                        className={`${secondaryBtnClass} !min-h-[28px] !px-2 !text-[10px] disabled:opacity-50`}
                      >
                        {geocodingId === loc.id ? t('locations.locating') : t('locations.findOnMap')}
                      </button>
                      <a
                        href={systemMapLinkUrl(loc)}
                        target="_blank"
                        rel="noreferrer"
                        title={t('locations.openSystemMaps')}
                        aria-label={t('locations.openSystemMaps')}
                        className={`${secondaryBtnClass} !min-h-[28px] !px-2 !text-[10px]`}
                      >
                        {t('locations.openSystemMaps')}
                      </a>
                      {point && (
                        <>
                          <a
                            href={locationMapLinkUrl(loc)}
                            target="_blank"
                            rel="noreferrer"
                            title={t('locations.openGoogleMaps')}
                            aria-label={t('locations.openNamedGoogleMaps', { name: loc.name })}
                            className={`${iconBtnClass} !min-w-[28px] !min-h-[28px] !w-7 !h-7`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          <a
                            href={locationOsmLinkUrl(loc)}
                            target="_blank"
                            rel="noreferrer"
                            title={t('locations.openOsm')}
                            aria-label={t('locations.openNamedOsm', { name: loc.name })}
                            className={`${iconBtnClass} !min-w-[28px] !min-h-[28px] !w-7 !h-7 font-mono !text-[10px] font-bold`}
                          >
                            OSM
                          </a>
                          <button
                            onClick={() => updateLocation(loc.id, { lat: undefined, lng: undefined })}
                            title={t('locations.clearPin')}
                            aria-label={t('locations.clearPinFor', { name: loc.name })}
                            className={`${iconBtnClass} !min-w-[28px] !min-h-[28px] !w-7 !h-7 hover:!text-red-500`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                    {point ? (
                      <>
                        <OsmMiniMap
                          point={point}
                          height={200}
                          onPick={(picked) => void pickPin(loc, picked)}
                        />
                        <div className="flex items-center justify-between gap-2">
                          <p className={`text-[10px] ${mutedText}`}>{t('locations.mapHint')}</p>
                          <button
                            onClick={() => void pickPin(loc, point, true)}
                            disabled={geocodingId === loc.id}
                            className={`${secondaryBtnClass} !min-h-[24px] !px-2 !text-[10px] disabled:opacity-50`}
                            title={t('locations.addressFromPinTitle')}
                          >
                            {t('locations.addressFromPin')}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <OsmMiniMap point={null} height={160} onPick={(picked) => void pickPin(loc, picked)} />
                        <p className={`text-[10px] leading-snug ${mutedText}`}>
                          {t('locations.mapEmptyHint')}
                        </p>
                      </>
                    )}
                    {geocodeMessage?.id === loc.id && (
                      <p className="text-[10px] italic text-sky-600 dark:text-sky-300">{geocodeMessage.text}</p>
                    )}
                    {point && (
                      <p className="text-[10px] text-slate-400">
                        {t('locations.mapDataBefore')} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap</a> {t('locations.mapDataAfter')}
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Location contacts (people domain) — the same people the call
                  sheet and crew list use; never a second copy of the details. */}
              <div className="flex flex-col gap-1">
                <span className={`text-[10px] font-medium ${mutedText}`}>{t('locations.siteContacts')}</span>
                {people.length === 0 ? (
                  <p className={`text-[10px] italic ${mutedText}`}>
                    {t('locations.siteContactsHint')}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {people.map((person) => {
                      const linked = (loc.contactIds ?? []).includes(person.id);
                      return (
                        <button
                          key={person.id}
                          onClick={() => toggleContact(loc, person.id)}
                          title={[person.role, person.phone, person.email].filter(Boolean).join(' · ') || person.displayName}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                            linked
                              ? 'bg-accent text-white border-sky-500'
                              : isLight
                                ? 'border-slate-300 text-slate-600 hover:bg-slate-100'
                                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {person.displayName}
                        </button>
                      );
                    })}
                  </div>
                )}
                {(loc.contactIds ?? []).length > 0 && (
                  <p className={`text-[10px] ${mutedText}`}>
                    {(loc.contactIds ?? [])
                      .map((id) => people.find((person) => person.id === id))
                      .filter((person): person is NonNullable<typeof person> => !!person)
                      .map((person) => [person.displayName, person.phone].filter(Boolean).join(' · '))
                      .join(' — ')}
                  </p>
                )}
              </div>

              <label className="flex flex-col gap-1">
                <span className={`text-[10px] font-medium ${mutedText}`}>{t('inspector.notes')}</span>
                <textarea
                  value={loc.notes ?? ''}
                  onChange={(e) => updateLocation(loc.id, { notes: e.target.value || undefined })}
                  placeholder={t('locations.notesPlaceholder')}
                  aria-label={t('locations.notesFor', { name: loc.name })}
                  rows={2}
                  className={`${inputClass} resize-y`}
                />
              </label>

              <LocationScoutSection
                location={loc}
                onUpdate={(update) => updateLocationWith(loc.id, update)}
                onSetPin={(point) => updateLocation(loc.id, point)}
                isLight={isLight}
                inputClass={inputClass}
                mutedText={mutedText}
                subCardClass={subCardClass}
                setNames={setNames}
              />

              {/* Master plan indicator (plan §13) */}
              <div className={`rounded-lg border px-2 py-1.5 flex items-center gap-2 flex-wrap ${subCardClass}`}>
                {master ? (
                  <>
                    <span className={`text-[11px] flex items-center gap-1 min-w-0 ${headingText}`}>
                      <Crosshair className="w-3 h-3 text-ok flex-shrink-0" />
                      {t('locations.masterPlan')}
                      <span className="truncate max-w-[160px]" title={master.name}>{master.name}</span>
                    </span>
                    <button
                      onClick={() => jumpToMasterPlan(master.id)}
                      title={t('locations.openSetupTitle')}
                      aria-label={t('locations.openMasterPlanFor', { name: loc.name })}
                      className={secondaryBtnClass}
                    >
                      {t('locations.open')}
                    </button>
                  </>
                ) : (
                  <span className={`text-[11px] italic ${mutedText}`}>
                    {t('locations.noMasterPlan')}
                  </span>
                )}
              </div>

              <p className={`text-[10px] ${mutedText}`}>
                {usageCount === 0
                  ? t('locations.noScenesLinked')
                  : t(usageCount === 1 ? 'locations.scenesLinkedOne' : 'locations.scenesLinkedMany', { count: usageCount })}
              </p>
              {/* Where this location is used: scenes, days, call sheets, tasks. */}
              <UsageList entries={usagesFor(usageIndex, 'location', loc.id)} isLight={isLight} />
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
