import type { LocationScout, LocationScoutStatus, LocationType } from './types';

export const SCOUT_STATUS_LABELS: Record<LocationScoutStatus, string> = {
  candidate: 'Candidate',
  shortlisted: 'Shortlisted',
  approved: 'Approved',
  rejected: 'Rejected',
};

/** The practical questions of a recce, in the order a tech scout asks them. */
export const SCOUT_FIELDS: Array<{ key: keyof LocationScout & string; label: string; placeholder: string }> = [
  { key: 'power', label: 'Power', placeholder: 'House power, distro, generator spot' },
  { key: 'parking', label: 'Parking', placeholder: 'Trucks, crew cars, permits' },
  { key: 'restrooms', label: 'Restrooms', placeholder: 'On site, honeywagon needed?' },
  { key: 'holding', label: 'Holding / base camp', placeholder: 'Cast holding, catering, green room' },
  { key: 'access', label: 'Access / load-in', placeholder: 'Stairs, lifts, door widths, hours' },
  { key: 'sound', label: 'Sound', placeholder: 'Traffic, flight path, HVAC, neighbours' },
  { key: 'light', label: 'Light', placeholder: 'Window directions, sun path, practicals' },
  { key: 'cellSignal', label: 'Cell signal / wifi', placeholder: 'Carrier bars, wifi' },
  { key: 'permits', label: 'Permits', placeholder: 'Film office, police, road closures' },
  { key: 'fee', label: 'Fee / terms', placeholder: 'Day rate, prep/wrap days, deposit' },
];

export const LOCATION_TYPE_LABELS: Record<LocationType, string> = {
  location: 'Location',
  studio: 'Studio',
  stage: 'Stage',
  venue: 'Venue',
  arena: 'Arena',
  outdoor: 'Outdoor',
  other: 'Other',
};
