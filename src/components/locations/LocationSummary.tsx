import { Camera, ChevronRight, MapPin } from 'lucide-react';
import type { Location } from '../../domain/locations';
import type { LocationType } from '../../domain/locations';
import { SCOUT_STATUS, SCOUT_STATUS_LABEL_KEYS } from './LocationScoutSection';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

/** Display labels for domain location types; stored values stay untouched. */
export const LOCATION_TYPE_LABEL_KEYS: Record<LocationType, I18nKey> = {
  location: 'locations.type.location',
  studio: 'locations.type.studio',
  stage: 'locations.type.stage',
  venue: 'locations.type.venue',
  arena: 'locations.type.arena',
  outdoor: 'locations.type.outdoor',
  other: 'locations.type.other',
};

export function LocationSummary({ location, scenes }: { location: Location; scenes: number }) {
  const { t } = useLanguage();
  const status = location.scout?.status && SCOUT_STATUS[location.scout.status];
  const photos = location.referenceAssetIds?.length;
  return (
    <summary className="location-summary">
      <span className="studio-icon-tile"><MapPin size={17} /></span>
      <span className="min-w-0">
        <strong className="block text-sm font-semibold wrap-anywhere">{location.name}</strong>
        <span className="block text-xs text-ink-muted wrap-anywhere">{location.address || t(LOCATION_TYPE_LABEL_KEYS[location.type])}</span>
      </span>
      <span className="flex items-center flex-wrap gap-2 text-xs text-ink-muted">
        {status && location.scout?.status && <span className={`rounded-md px-2 py-1 font-semibold ${status.className}`}>{t(SCOUT_STATUS_LABEL_KEYS[location.scout.status])}</span>}
        {location.address && <span>{t(LOCATION_TYPE_LABEL_KEYS[location.type])}</span>}
        {!!photos && <span className="inline-flex items-center gap-1"><Camera size={14} />{t(photos === 1 ? 'locations.photoOne' : 'locations.photoMany', { count: photos })}</span>}
        <span>{t(scenes === 1 ? 'locations.sceneOne' : 'locations.sceneMany', { count: scenes })}</span>
      </span>
      <ChevronRight className="text-ink-muted group-open:rotate-90" size={16} />
    </summary>
  );
}
