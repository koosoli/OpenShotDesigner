import React from 'react';
import { MapPin } from 'lucide-react';
import { setLocationsCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { createId } from '../../domain/ids';
import { linkSetNameToLocation, locationForSetName, unlinkSetName } from '../../domain/locations';
import { useLanguage } from '../../i18n/LanguageContext';

interface SetLocationLinkProps {
  /** The set as the script names it — the location part of a scene heading. */
  setName: string;
  isLight: boolean;
  /** Compact chip for a script line; the default is a labelled control. */
  compact?: boolean;
}

const CREATE = '__create__';
const NONE = '__none__';

/**
 * Link the set a scene heading names to a project location, in one control.
 *
 * The association used to live only on Script → Reports → Locations, a step
 * nothing pointed at, so the usual way to discover it was a call sheet that
 * said "address not entered". This is the same action — an alias on the
 * location, see `domain/locations/linking.ts` — offered wherever the set name
 * appears: on the heading itself and on the sheet that needs the address.
 */
export const SetLocationLink: React.FC<SetLocationLinkProps> = ({ setName, isLight: _isLight, compact }) => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const locations = project.locations ?? [];
  const linked = locationForSetName(locations, setName);
  if (!setName.trim()) return null;

  const choose = (value: string) => {
    if (value === NONE) {
      runCommand(setLocationsCommand, { update: (current) => unlinkSetName(current, setName), description: `Unlink ${setName} from its location` });
      return;
    }
    if (value === CREATE) {
      const location = { id: createId('loc'), name: setName.trim(), type: 'location' as const, referenceAssetIds: [] };
      runCommand(setLocationsCommand, { update: (current) => [...current, location], description: `Add location ${location.name}` });
      return;
    }
    runCommand(setLocationsCommand, { update: (current) => linkSetNameToLocation(current, setName, value), description: `Link ${setName} to a location` });
  };

  const tone = linked
    ? 'border-emerald-300 dark:border-emerald-700/60 bg-ok-soft text-emerald-800 dark:text-emerald-300'
    : 'border-amber-300 dark:border-amber-700/60 bg-warn-soft text-warn';

  return (
    <label
      className={`inline-flex items-center gap-1 rounded-md border ${tone} ${compact ? 'px-1 py-0 text-[10px]' : 'px-1.5 py-0.5 text-[10px]'} font-semibold max-w-full`}
      title={linked ? (linked.address ? t('locations.linkedToAddress', { name: linked.name, address: linked.address }) : t('locations.linkedNoAddress', { name: linked.name })) : t('locations.notLinkedTitle')}
    >
      <MapPin className="w-3 h-3 shrink-0" />
      <select
        value={linked?.id ?? NONE}
        onChange={(event) => choose(event.target.value)}
        aria-label={t('locations.locationFor', { name: setName })}
        className="bg-transparent outline-none cursor-pointer min-w-0 max-w-[180px] truncate"
      >
        <option value={NONE}>{linked ? t('locations.unlink') : t('locations.linkLocation')}</option>
        {locations.map((location) => (
          <option key={location.id} value={location.id}>
            {location.name}{location.address ? ` — ${location.address}` : ''}
          </option>
        ))}
        {!locations.some((location) => location.name.trim().toLowerCase() === setName.trim().toLowerCase()) && (
          <option value={CREATE}>{t('locations.createNamed', { name: setName.trim() })}</option>
        )}
      </select>
    </label>
  );
};
