import { Camera, ChevronRight, MapPin } from 'lucide-react';
import type { Location } from '../../domain/locations';
import { LOCATION_TYPE_LABELS } from '../../domain/locations/scoutFields';
import { SCOUT_STATUS } from './LocationScoutSection';

export function LocationSummary({ location, scenes }: { location: Location; scenes: number }) {
  const status = location.scout?.status && SCOUT_STATUS[location.scout.status];
  const photos = location.referenceAssetIds?.length;
  return (
    <summary className="location-summary">
      <span className="studio-icon-tile"><MapPin size={17} /></span>
      <span className="min-w-0">
        <strong className="block text-sm font-semibold wrap-anywhere">{location.name}</strong>
        <span className="block text-xs text-ink-muted wrap-anywhere">{location.address || LOCATION_TYPE_LABELS[location.type]}</span>
      </span>
      <span className="flex items-center flex-wrap gap-2 text-xs text-ink-muted">
        {status && <span className={`rounded-md px-2 py-1 font-semibold ${status.className}`}>{status.label}</span>}
        {location.address && <span>{LOCATION_TYPE_LABELS[location.type]}</span>}
        {!!photos && <span className="inline-flex items-center gap-1"><Camera size={14} />{photos} photo{photos === 1 ? '' : 's'}</span>}
        <span>{scenes} scene{scenes === 1 ? '' : 's'}</span>
      </span>
      <ChevronRight className="text-ink-muted group-open:rotate-90" size={16} />
    </summary>
  );
}
