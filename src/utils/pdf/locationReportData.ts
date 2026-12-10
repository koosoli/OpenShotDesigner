import type { Project } from '../../types';
import { LOCATION_TYPE_LABELS, SCOUT_FIELDS, SCOUT_STATUS_LABELS } from '../../domain/locations/scoutFields';
import { machineTimeZone } from '../../domain/sun';
import { resolvePdfRasterBytes } from './imageBytes';

export async function fromLocationReportProject(project: Project) {
  const locations = project.locations ?? [];
  /** A page per location that has been scouted or photographed. */
  const scoutPdfPages = async () => {
    const pages = [];
    for (const location of locations) {
      const scout = location.scout ?? {};
      const fields = SCOUT_FIELDS.flatMap((field) => {
        const value = scout[field.key];
        return typeof value === 'string' && value ? [[field.label, value] as [string, string]] : [];
      });
      if (scout.scoutedOn || scout.scoutedBy) fields.unshift(['Scouted', [scout.scoutedOn, scout.scoutedBy].filter(Boolean).join(' · ')]);
      if (location.address) fields.unshift(['Address', location.address]);
      const photoIds = location.referenceAssetIds ?? [];
      if (!scout.status && fields.length <= 1 && photoIds.length === 0) continue;
      const photos = [];
      for (const assetId of photoIds) {
        const resolved = await resolvePdfRasterBytes(assetId);
        const meta = scout.photos?.[assetId];
        photos.push({
          ...(resolved ? { imageBytes: resolved.bytes, mimeType: resolved.mimeType } : {}),
          caption: [meta?.caption, meta?.takenAt?.replace('T', ' ').slice(0, 16), meta?.heading !== undefined ? `facing ${meta.heading}°` : undefined].filter(Boolean).join(' · '),
        });
      }
      pages.push({
        name: location.name,
        summary: [
          scout.status ? SCOUT_STATUS_LABELS[scout.status] : undefined,
          scout.rating ? `${scout.rating}/5` : undefined,
          scout.candidateFor ? `candidate for ${scout.candidateFor}` : undefined,
        ].filter(Boolean).join(' · ') || undefined,
        fields,
        photos,
      });
    }
    return pages;
  };

  const peopleById = new Map(project.people?.map((person) => [person.id, person.displayName]));
  const setupCounts = new Map<string, number>();
  for (const { locationId } of project.setups) {
    if (locationId) setupCounts.set(locationId, (setupCounts.get(locationId) ?? 0) + 1);
  }
  const timeZone = machineTimeZone();
  return {
    locations: locations.map((location) => ({
      name: location.name, type: LOCATION_TYPE_LABELS[location.type],
      address: location.address ?? '—', timeZone: location.timeZone ?? timeZone,
      contacts: (location.contactIds ?? []).map((id) => peopleById.get(id)).filter(Boolean).join(', ') || '—',
      scenes: String(setupCounts.get(location.id) ?? 0),
      mapPin: location.lat !== undefined && location.lng !== undefined ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : '—',
      notes: [location.notes,
        location.scout?.status ? `Scout: ${SCOUT_STATUS_LABELS[location.scout.status]}${location.scout.rating ? ` (${location.scout.rating}/5)` : ''}` : undefined,
      ].filter(Boolean).join(' · '),
    })),
    scoutPages: await scoutPdfPages(),
  };
}
