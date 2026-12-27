import type { I18nKey, I18nParams } from '../../i18n/dictionary';
import type { DoodWorkStatus } from '../../domain/reports';

/**
 * Display-layer localisation for schedule domain strings.
 *
 * Domain results (DOOD status titles, strip labels, daylight notes,
 * call-sheet change fields, Exhibit G warnings) carry English text that is
 * also stored, printed and exported, so it is never rewritten here — these
 * helpers only decide what the interface shows, matching the domain's fixed
 * wording/templates exactly and falling back to the original string for
 * anything user-entered. Print documents and CSV/PDF exports keep using the
 * English originals.
 */
export type Translate = (key: I18nKey, params?: I18nParams) => string;

/** DOOD status titles by status; codes (SW/W/WF/…) stay as printed. */
export const DOOD_STATUS_TITLE_KEYS: Record<DoodWorkStatus, I18nKey> = {
  start: 'scheduleScript.dood.start',
  work: 'scheduleScript.dood.work',
  finish: 'scheduleScript.dood.finish',
  start_finish: 'scheduleScript.dood.startFinish',
  drop: 'scheduleScript.dood.drop',
  pickup: 'scheduleScript.dood.pickup',
  hold: 'scheduleScript.dood.hold',
  travel: 'scheduleScript.dood.travel',
  rehearsal: 'callsheet.rehearsal',
  fitting: 'scheduleScript.dood.fitting',
  holiday: 'schedule.holiday',
  off: 'scheduleScript.dood.off',
};

/**
 * A coverage-matrix camera column as shown: the auto-named `Cam A` form
 * localises, a name the user typed themselves shows as-is. The stored
 * column id never changes.
 */
export const cameraColumnDisplay = (t: Translate, cam: string): string => {
  const match = /^Cam ([A-Z])$/.exec(cam);
  return match ? t('storyboard.camLabel', { label: match[1] }) : cam;
};

/** Manual banner defaults (stored as the label when no custom text was typed). */
const BANNER_LABEL_KEYS: Record<string, I18nKey> = {
  Meal: 'schedule.meal',
  Move: 'schedule.move',
  Rehearsal: 'callsheet.rehearsal',
  'Load In': 'schedule.loadIn',
  Strike: 'schedule.strike',
  Other: 'schedule.other',
};

/**
 * A strip/block label from `blockLabel` / the printable board, as shown on
 * screen (month calendar, day lists, one-liner banners). User-entered
 * headings, setup names and banner text pass through untouched; only the
 * domain's fixed templates and defaults are rebuilt.
 */
export const stripLabelDisplay = (t: Translate, label: string): string => {
  const bannerKey = BANNER_LABEL_KEYS[label];
  if (bannerKey) return t(bannerKey);
  let match = /^Scene (\S+) — (.+)$/.exec(label);
  if (match) return t('scheduleScript.strip.sceneHeading', { scene: match[1], heading: match[2] });
  match = /^Shot (\S+) — (.+)$/.exec(label);
  if (match) return t('scheduleScript.strip.shotName', { shot: match[1], name: match[2] });
  match = /^(\d+) shots · (.+)$/.exec(label);
  if (match) return t('scheduleScript.strip.shotsList', { count: match[1], list: match[2] });
  if (label === 'Unresolved shot') return t('scheduleScript.strip.unresolvedShot');
  if (label === 'Setup') return t('moodboard.linkKind.setup');
  if (label === 'Block') return t('scheduleScript.strip.block');
  match = /^Scene (\S{6})$/.exec(label);
  if (match) return t('scheduleScript.strip.sceneStub', { id: match[1] });
  match = /^Setup (\S{6})$/.exec(label);
  if (match) return t('scheduleScript.strip.setupStub', { id: match[1] });
  match = /^Segment (\S{6})$/.exec(label);
  if (match) return t('scheduleScript.strip.segmentStub', { id: match[1] });
  match = /^Cue (\S{6})$/.exec(label);
  if (match) return t('scheduleScript.strip.cueStub', { id: match[1] });
  return label;
};

/** Block-kind word shown under a strip when nothing more specific applies. */
export const blockKindDisplay = (t: Translate, kind: string): string => {
  switch (kind) {
    case 'scene': return t('script.scene');
    case 'setup': return t('moodboard.linkKind.setup');
    case 'segment': return t('scheduleScript.strip.segment');
    case 'manual': return t('scheduleScript.strip.banner');
    case 'shots': return t('schedule.shots');
    case 'cue': return t('scheduleScript.strip.cue');
    default: return kind;
  }
};

/** Daylight note from `deriveDaylight`, rebuilt sentence by sentence. */
export const daylightNoteDisplay = (t: Translate, note: string): string =>
  note
    .split(/(?<=\.) /)
    .map((sentence) => {
      if (sentence === 'Polar night — the sun does not rise at this location today.') {
        return t('scheduleScript.daylight.polarNight');
      }
      if (sentence === 'Midnight sun — the sun does not set at this location today.') {
        return t('scheduleScript.daylight.midnightSun');
      }
      const match = /^Time zone “(.+)” is not recognised here — times are shown in (.+), this machine’s zone\.$/.exec(sentence);
      if (match) return t('scheduleScript.daylight.timeZone', { requested: match[1], zone: match[2] });
      return sentence;
    })
    .join(' ');

/** Call-sheet change-log field labels (`diffCallSheetSnapshots`). */
const CHANGE_FIELD_KEYS: Record<string, I18nKey> = {
  'Production title': 'starter.productionTitle',
  'Production company': 'scheduleScript.change.productionCompany',
  'Production company details': 'scheduleScript.change.productionCompanyDetails',
  'Production logo': 'scheduleScript.change.productionLogo',
  'Day name': 'scheduleScript.change.dayName',
  Date: 'script.date',
  'Crew call': 'callsheet.crewCall',
  'Planned wrap': 'scheduleScript.change.plannedWrap',
  Weather: 'callsheet.weather',
  Parking: 'locations.scoutField.parking',
  'Walkie channels': 'callsheet.walkieChannels',
  'Unit base': 'callsheet.unitBase',
  'Nearest hospital': 'callsheet.nearestHospital',
  'Safety notes': 'scheduleScript.change.safetyNotes',
  'General notes': 'callsheet.generalNotes',
  'Pick-up notes': 'scheduleScript.change.pickupNotes',
  Schedule: 'workspace.short.schedule',
  Cast: 'script.cast',
  Crew: 'contacts.kind.crew',
  Locations: 'workspace.short.locations',
  'Location maps': 'scheduleScript.change.locationMaps',
  'Department heads': 'scheduleScript.change.departmentHeads',
  Daylight: 'scheduleScript.change.daylight',
  'Next-day look-ahead': 'scheduleScript.change.lookAhead',
  'Cast contact visibility': 'scheduleScript.change.castContactVisibility',
  'Call sheet type': 'scheduleScript.change.callSheetType',
  'Pick-ups': 'scheduleScript.change.pickups',
};

export const callSheetChangeFieldDisplay = (t: Translate, field: string): string => {
  const key = CHANGE_FIELD_KEYS[field];
  return key ? t(key) : field;
};

/** Before/after values in the change log; user content passes through. */
export const callSheetChangeValueDisplay = (t: Translate, field: string, value: string): string => {
  const items = /^(\d+) items?$/.exec(value);
  if (items) {
    return t(items[1] === '1' ? 'scheduleScript.change.item' : 'scheduleScript.change.items', { count: items[1] });
  }
  if (value === 'changed') return t('scheduleScript.change.changed');
  if (field === 'Cast contact visibility' && value === 'true') return t('scheduleScript.change.true');
  if (field === 'Cast contact visibility' && value === 'false') return t('scheduleScript.change.false');
  if (field === 'Call sheet type') {
    if (value === 'shoot') return t('schedule.shoot');
    if (value === 'rehearsal') return t('callsheet.rehearsal');
    if (value === 'scout') return t('callsheet.scout');
    if (value === 'event') return t('callsheet.event');
  }
  return value;
};

/** Exhibit G warning messages (`exhibitGWarnings`), rebuilt from templates. */
export const exhibitWarningDisplay = (t: Translate, message: string): string => {
  const who = (name: string) => (name === 'Performer' ? t('scheduleScript.exhibit.performer') : name);
  let match = /^(.+): no report time\.$/.exec(message);
  if (match) return t('scheduleScript.exhibit.noReportTime', { who: who(match[1]) });
  match = /^(.+): no dismissal time\.$/.exec(message);
  if (match) return t('scheduleScript.exhibit.noDismissalTime', { who: who(match[1]) });
  match = /^(.+): (\d+) meal penalty periods?\.$/.exec(message);
  if (match) {
    return t(match[2] === '1' ? 'scheduleScript.exhibit.mealPenaltyOne' : 'scheduleScript.exhibit.mealPenaltyMany', {
      who: who(match[1]),
      count: match[2],
    });
  }
  match = /^(.+): (1st|2nd) meal ends before it starts\.$/.exec(message);
  if (match) return t('scheduleScript.exhibit.mealOrder', { who: who(match[1]), label: match[2] === '1st' ? '1' : '2' });
  match = /^(.+): (1st|2nd) meal is under (\d+) minutes and does not count\.$/.exec(message);
  if (match) {
    return t('scheduleScript.exhibit.mealShort', {
      who: who(match[1]),
      label: match[2] === '1st' ? '1' : '2',
      minutes: match[3],
    });
  }
  match = /^(.+): (\S+) overtime \(weekly\)\.$/.exec(message);
  if (match) return t('scheduleScript.exhibit.overtimeWeekly', { who: who(match[1]), duration: match[2] });
  match = /^(.+): (\S+) overtime\.$/.exec(message);
  if (match) return t('scheduleScript.exhibit.overtime', { who: who(match[1]), duration: match[2] });
  match = /^(.+): a minor worked (\S+), over the (\S+) limit\.$/.exec(message);
  if (match) return t('scheduleScript.exhibit.minorHours', { who: who(match[1]), worked: match[2], limit: match[3] });
  match = /^(.+): only (\S+) rest since the last dismissal \(forced call\)\.$/.exec(message);
  if (match) return t('scheduleScript.exhibit.forcedCall', { who: who(match[1]), rest: match[2] });
  return message;
};

/** Schedule-variance label (`dailyProgressReport`) as shown on screen. */
export const varianceLabelDisplay = (t: Translate, label: string): string => {
  if (label === 'on schedule') return t('scheduleScript.report.onSchedule');
  const match = /^(\S+) (behind|ahead)$/.exec(label);
  if (match) {
    return t(match[2] === 'behind' ? 'scheduleScript.report.behind' : 'scheduleScript.report.ahead', {
      duration: match[1],
    });
  }
  return label;
};

/** Skip-reason suggestions; the stored reason stays the English value. */
export const SKIP_REASON_KEYS: Record<string, I18nKey> = {
  Rain: 'scheduleScript.skip.rain',
  Weather: 'callsheet.weather',
  'Ran out of time': 'scheduleScript.skip.ranOutOfTime',
  'Lost light': 'scheduleScript.skip.lostLight',
  'Cast unavailable': 'scheduleScript.skip.castUnavailable',
  Location: 'scheduleScript.skip.location',
  Equipment: 'budget.category.equipment',
};

/** Location-map capture failure reasons (`captureLocationMap`). */
const MAP_REASON_KEYS: Record<string, I18nKey> = {
  'Map images need a browser.': 'scheduleScript.map.needBrowser',
  'You are offline — connect once to fetch the map.': 'scheduleScript.map.offline',
  'This browser cannot compose images.': 'scheduleScript.map.cannotCompose',
  'No map tiles could be fetched.': 'scheduleScript.map.noTiles',
  'The map image could not be encoded.': 'scheduleScript.map.cannotEncode',
};

export const mapReasonDisplay = (t: Translate, reason: string): string => {
  const key = MAP_REASON_KEYS[reason];
  return key ? t(key) : reason;
};

/** Schedule CSV import failure (`planScheduleCsvImport`). */
export const scheduleImportErrorDisplay = (t: Translate, message: string): string =>
  message === 'No scene column found — the file needs a header row with a “Scene” column.'
    ? t('scheduleScript.import.noSceneColumn')
    : message;
