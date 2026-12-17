import { Project, ScriptLine, ScriptMark } from '../types';
import {
  SAMPLE_DIALOGUE_SCREENPLAY,
  SAMPLE_NOIR_SCREENPLAY,
  SAMPLE_SCENES,
  SAMPLE_SCREENPLAY,
} from '../constants/presets';
import { parseScreenplay } from '../components/script/screenplayParser';
import { createId } from '../domain/ids';
import { createExampleConnectionDiagram } from '../domain/connections';
import type { CastAssignment, Person } from '../domain/people';
import type { ProjectBudget } from '../domain/budget';
import { hasStandingContent } from '../domain/reports';
import type { StandingCallSheet } from '../domain/reports';
import type { BreakdownCategory, BreakdownItem, Character } from '../domain/script';
import { tagBreakdownItem } from '../domain/script';
import { deriveScriptBreakdown } from '../domain/script/logic';
import type { PowerCircuit, PowerConsumer, PowerPlan, PowerSource } from '../domain/power';
import type { RiggingItem, SuspendedLoad, TrussElement, TrussProfile } from '../domain/rigging';
import type { Location } from '../domain/locations';
import { sampleScoutFor } from './sampleScout';
import { withSampleStoryboards } from './sampleStoryboards';
import type { DoodOverride, PerformerTimeEntry } from '../domain/reports';
import type { LogisticsContainer, PackedItem } from '../domain/logistics';
import type { MoodBoard, MoodBoardCard, MoodBoardSection } from '../domain/moodboard';
import type { Task, TaskBoard, TaskColumn, TaskPriority } from '../domain/tasks';
import type {
  CoverageMatrix,
  ProductionCalendarEvent,
  ProductionDay,
  RunOfShowCue,
  ScheduleBlock,
} from '../domain/scheduling';

/**
 * The screenplay that ships with the example scenes, and the linings that tie
 * it to their shots. Ranges are found by their text rather than by line number,
 * so editing the sample screenplay can never silently mis-line it.
 */

/**
 * Which bundled screenplay to parse: one template's own script or both
 * scenes concatenated (the combined default keeps existing consumers working).
 */
export type SampleScreenplayVariant = 'dialogue' | 'noir' | 'full';

const SAMPLE_SCREENPLAY_BY_VARIANT: Record<SampleScreenplayVariant, string> = {
  dialogue: SAMPLE_DIALOGUE_SCREENPLAY,
  noir: SAMPLE_NOIR_SCREENPLAY,
  full: SAMPLE_SCREENPLAY,
};

export const parseSampleScreenplay = (
  which: SampleScreenplayVariant = 'full'
): ScriptLine[] => parseScreenplay(SAMPLE_SCREENPLAY_BY_VARIANT[which], 'Sample scene.fountain');

/** The bundled templates explicitly cover three script pages each. */
export const samplePageEighths = (sceneNumber: string): number | undefined =>
  sceneNumber === '1' || sceneNumber === '2' ? 24 : undefined;

/** Add known template page counts without estimating arbitrary screenplays. */
export const withSamplePageEighths = <T extends { sceneNumber: string; pageLengthEighths?: number }>(
  scenes: readonly T[],
): T[] => scenes.map((scene) => {
  const known = samplePageEighths(scene.sceneNumber);
  return scene.pageLengthEighths === undefined && known !== undefined
    ? { ...scene, pageLengthEighths: known }
    : { ...scene };
});

interface SampleLining {
  /** Template setup this lining belongs to. */
  templateId: string;
  /** Shot id as it appears in SAMPLE_SCENES. */
  shotId: string;
  from: string;
  to: string;
  label: string;
  description: string;
  color: string;
}

const SAMPLE_LININGS: SampleLining[] = [
  {
    templateId: 'setup-dialogue-classic',
    shotId: 'shot-1a',
    from: 'Rain on the window',
    to: 'She leaves.',
    label: '1/1',
    description: 'Master',
    color: '#0284c7',
  },
  {
    templateId: 'setup-dialogue-classic',
    shotId: 'shot-1b',
    from: 'You want to tell me',
    to: 'walk out of a building',
    label: '1/2',
    description: 'OTS Alex',
    color: '#dc2626',
  },
  {
    templateId: 'setup-dialogue-classic',
    shotId: 'shot-1c',
    from: "I don't know what",
    to: 'Ask your brother',
    label: '1/3',
    description: 'OTS Sarah, push in',
    color: '#16a34a',
  },
  {
    templateId: 'setup-noir-interrogation',
    shotId: 'shot-2a',
    from: 'A woman died in that stairwell',
    to: 'You had nothing an hour ago',
    label: '2/1',
    description: 'CU Suspect',
    color: '#0284c7',
  },
  {
    templateId: 'setup-noir-interrogation',
    shotId: 'shot-2b',
    from: 'Twelve minutes',
    to: 'So I broke a rule',
    label: '2/2',
    description: 'Two-shot',
    color: '#dc2626',
  },
];

/**
 * Linings for one template scene against a parsed copy of the sample
 * screenplay. `mapShotId` lets a caller that re-ids the cloned shots point the
 * linings at the new ids.
 */
export const sampleMarksFor = (
  templateId: string,
  lines: ScriptLine[],
  sceneNumber: string,
  mapShotId: (shotId: string) => string | undefined = (id) => id
): ScriptMark[] => {
  const idOf = (needle: string) => lines.find((line) => line.text.includes(needle))?.id;

  return SAMPLE_LININGS.filter((lining) => lining.templateId === templateId)
    .map((lining) => {
      const startLineId = idOf(lining.from);
      const endLineId = idOf(lining.to);
      const shotId = mapShotId(lining.shotId);
      if (!startLineId || !endLineId || !shotId) return null;
      return {
        id: createId('mark'),
        shotId,
        startLineId,
        endLineId,
        label: lining.label,
        description: lining.description,
        color: lining.color,
        sceneNumber,
      } as ScriptMark;
    })
    .filter((mark): mark is ScriptMark => !!mark);
};

/**
 * Breakdown elements for the example screenplay, keyed to the action line each
 * one is named in. The element half of the breakdown could not be created at
 * all until this session, so the example production demonstrated an empty
 * Elements report — which teaches nothing (plan §42).
 */
const SAMPLE_BREAKDOWN_TAGS: Array<{ category: BreakdownCategory; name: string; notes?: string; from: string }> = [
  { category: 'prop', name: 'Ledger', notes: 'Hero prop — Alex turns a page on camera', from: 'Rain on the window' },
  { category: 'sfx', name: 'Rain on window', notes: 'Rain bar outside the practical window', from: 'Rain on the window' },
  { category: 'prop', name: 'Coffee table', from: 'coffee table. SARAH' },
  { category: 'prop', name: 'Tape recorder', notes: 'Must run visibly — period reels', from: 'One lamp over a metal table' },
  { category: 'special_equipment', name: 'Practical table lamp', notes: 'Dimmable, switched in shot', from: 'One lamp over a metal table' },
  { category: 'prop', name: 'Handcuffs', notes: 'Quick-release for the performer', from: 'the edge of the pool of light' },
  { category: 'wardrobe', name: 'Sweat-soaked shirt', notes: 'Three identical copies for continuity', from: 'table ring, shirt dark with sweat' },
  { category: 'prop', name: 'Photograph', notes: 'Art department to supply the insert', from: 'He sits back down and slides' },
  { category: 'stunt', name: 'Detective grabs suspect from behind', notes: 'Stunt coordinator to choreograph; padded chair back', from: 'The DETECTIVE stands, walks around behind him' },
  { category: 'extras', name: 'Uniformed officer at the door', notes: '1 background, police uniform', from: 'One lamp over a metal table' },
];

/** Categories added after the first sample breakdown, for projects that already hold the rest. */
const LATER_SAMPLE_CATEGORIES: ReadonlySet<BreakdownCategory> = new Set(['stunt', 'extras']);

/**
 * Tag the example elements against a parsed copy of the example screenplay.
 * Matching by the opening words of an action line is the same trick
 * `sampleMarksFor` uses: the template cannot know the line ids, which are
 * generated fresh for every project.
 */
export const sampleBreakdownItems = (lines: ScriptLine[]): BreakdownItem[] => {
  let items: BreakdownItem[] = [];
  for (const tag of SAMPLE_BREAKDOWN_TAGS) {
    const line = lines.find((candidate) => candidate.text.includes(tag.from));
    if (!line) continue;
    items = tagBreakdownItem(items, {
      category: tag.category,
      name: tag.name,
      notes: tag.notes,
      scriptLineIds: [line.id],
    });
  }
  return items;
};

export { SAMPLE_DIALOGUE_SCREENPLAY, SAMPLE_NOIR_SCREENPLAY, SAMPLE_SCREENPLAY };

/**
 * Example scheduling data for template projects: shoot days with strips on the
 * board, calendar lines on the timeline, populated call-sheet details and a
 * coverage matrix — so every schedule tab demonstrates how it works (plan §42:
 * a feature that renders empty teaches nothing). References the stable
 * SAMPLE_SCENES template ids; entity ids are generated fresh per project.
 */
export interface SampleScheduleMeta {
  people: Person[];
  productionDays: ProductionDay[];
  scheduleBlocks: ScheduleBlock[];
  productionCalendarEvents: ProductionCalendarEvent[];
  coverageMatrix: CoverageMatrix;
  productionCompany?: string;
  productionCompanyInfo?: {
    address?: string;
    phone?: string;
    email?: string;
    website?: string;
  };
  standingCallSheet?: StandingCallSheet;
  budget?: ProjectBudget;
}

/** ISO date `offset` days from today, local time. */
const isoFromToday = (offset: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

export const sampleScheduleMeta = (templateIds?: ReadonlyMap<string, string>): SampleScheduleMeta => {
  // Departments use the canonical PRODUCTION_DEPARTMENTS names so the crew list
  // groups them, and the crew roles use the canonical KEY_CREW_ROLES titles so
  // the Key crew block on the Crew page resolves every head.
  const people: Person[] = [
    { id: createId('person'), displayName: 'Mara Vogel', kind: 'crew', department: 'Direction', role: 'Director', phone: '+49 170 555 0101', email: 'mara@lanternsample.example', rateCard: { amount: 6500, basis: 'flat' } },
    { id: createId('person'), displayName: 'Jonas Feld', kind: 'crew', department: 'Camera', role: 'Director of Photography', phone: '+49 170 555 0102', email: 'jonas@lanternsample.example', rateCard: { amount: 780, basis: 'day' }, rate: 'Kit fee €120/day on top' },
    { id: createId('person'), displayName: 'Priya Anand', kind: 'crew', department: 'Direction', role: '1st Assistant Director', phone: '+49 170 555 0103', productionPhone: '+49 151 555 0011', email: 'priya@lanternsample.example', rateCard: { amount: 3100, basis: 'week' } },
    { id: createId('person'), displayName: 'Elif Kaya', kind: 'crew', department: 'Production', role: 'Producer', phone: '+49 170 555 0106', productionPhone: '+49 151 555 0012', email: 'elif@lanternsample.example', rateCard: { amount: 9000, basis: 'flat', vatPercent: 0 } },
    { id: createId('person'), displayName: 'Tom Reilly', kind: 'crew', department: 'Lighting / Electric', role: 'Gaffer', phone: '+49 170 555 0104', rateCard: { amount: 620, basis: 'day' } },
    { id: createId('person'), displayName: 'Dana Osei', kind: 'crew', department: 'Grip', role: 'Key Grip', phone: '+49 170 555 0107', rateCard: { amount: 580, basis: 'day' } },
    { id: createId('person'), displayName: 'Alex Kim', kind: 'crew', department: 'Sound', role: 'Production Sound Mixer', phone: '+49 170 555 0105', rateCard: { amount: 650, basis: 'day' } },
    { id: createId('person'), displayName: 'Ruth Adeyemi', kind: 'crew', department: 'Direction', role: 'Script Supervisor', phone: '+49 170 555 0108', rateCard: { amount: 480, basis: 'day' } },
    { id: createId('person'), displayName: 'Alex Hunter', kind: 'cast', department: 'Cast', role: 'Lead — "Sarah"', phone: '+49 171 555 0201', email: 'alex.hunter@casting.example', rateCard: { amount: 950, basis: 'day' } },
    { id: createId('person'), displayName: 'Marco Lenz', kind: 'cast', department: 'Cast', role: 'Lead — "Alex"', phone: '+49 171 555 0203', email: 'marco.lenz@casting.example', rateCard: { amount: 900, basis: 'day' } },
    { id: createId('person'), displayName: 'Noah Brecht', kind: 'cast', department: 'Cast', role: 'Lead — "Suspect"', phone: '+49 171 555 0202', address: 'Hamburg (travelling in)', hotelName: 'Hotel Astoria', hotelAddress: 'Kohlfurter Strasse 8, Berlin', hotelCheckIn: isoFromToday(6), hotelCheckOut: isoFromToday(9) },
    { id: createId('person'), displayName: 'Yara Solis', kind: 'cast', department: 'Cast', role: 'Lead — "Detective"', phone: '+49 171 555 0204', address: 'Munich (travelling in)', hotelName: 'Hotel Astoria', hotelAddress: 'Kohlfurter Strasse 8, Berlin', hotelCheckIn: isoFromToday(6), hotelCheckOut: isoFromToday(9) },
  ];

  /** Sample-data helper: the crew member holding a given role title. */
  const crewIdByRole = (list: Person[], role: string): string =>
    list.find((person) => person.kind === 'crew' && person.role === role)?.id ?? '';

  /** Sample-data helper: the actor cast as a given character name. */
  const castByRoleName = (characterName: string): string =>
    people.find((person) => (person.role ?? '').includes(`"${characterName}"`))?.id ?? '';

  const bRehearsal: ScheduleBlock = { id: createId('block'), kind: 'manual', label: 'Blocking rehearsal', manualType: 'rehearsal', estimatedMinutes: 30 };
  const resolve = (id: string) => templateIds?.get(id) ?? id;
  const bScene1: ScheduleBlock = { id: createId('block'), kind: 'setup', setupId: resolve('setup-dialogue-classic'), estimatedMinutes: 180 };
  const bPickups1: ScheduleBlock = { id: createId('block'), kind: 'shots', shotIds: [resolve('shot-1c')], estimatedMinutes: 30 };
  const bLunch: ScheduleBlock = { id: createId('block'), kind: 'manual', label: 'Lunch', manualType: 'meal', estimatedMinutes: 45 };
  const bScene2: ScheduleBlock = { id: createId('block'), kind: 'setup', setupId: resolve('setup-noir-interrogation'), estimatedMinutes: 150 };
  const bMove: ScheduleBlock = { id: createId('block'), kind: 'manual', label: 'Company move to studio', manualType: 'move', estimatedMinutes: 30 };
  const bPickups2: ScheduleBlock = { id: createId('block'), kind: 'shots', shotIds: [resolve('shot-2b')], estimatedMinutes: 25 };

  const productionDays: ProductionDay[] = [
    {
      id: createId('day'),
      name: 'Day 1 — Diner dialogue',
      date: isoFromToday(7),
      crewCall: '09:00',
      plannedWrap: '18:00',
      callSheet: {
        type: 'shoot',
        parking: 'Crew lot behind the diner, gate code 4413',
        nearestHospital: 'St. Clare General, 2.1 km',
        weatherSummary: 'Clear, 21 °C, light wind',
        safetyNotes: 'Hot surfaces on the kitchen set — gloves required during resets.',
        generalNotes: 'Unit base at the diner. Catering next to the truck bay.',
      },
      scheduleBlockIds: [bRehearsal.id, bScene1.id, bPickups1.id, bLunch.id],
    },
    {
      id: createId('day'),
      name: 'Day 2 — Interrogation room',
      date: isoFromToday(8),
      crewCall: '08:30',
      plannedWrap: '17:30',
      callSheet: {
        type: 'shoot',
        parking: 'Studio underground, level -1',
        nearestHospital: 'Urban Medical Center, 4 km',
        weatherSummary: 'Overcast, 17 °C (interior day)',
        safetyNotes: 'Low-key lighting rig — mind cable runs in the dark.',
        generalNotes: 'Art department resets the room at lunch.',
        pickupNotes: 'Unit driver runs the hotel shuttle; crew van leaves the production office at 07:45.',
        personCalls: [
          { id: createId('call'), personId: castByRoleName('Suspect'), time: '07:45', note: 'Make-up & wardrobe' },
          { id: createId('call'), personId: castByRoleName('Detective'), time: '08:00', note: 'Make-up' },
          { id: createId('call'), personId: crewIdByRole(people, 'Gaffer'), time: '07:00', note: 'Pre-rig the interrogation room' },
        ],
        pickups: [
          { id: createId('pickup'), personId: castByRoleName('Suspect'), time: '07:15', location: 'Hotel Astoria lobby', notes: 'Straight to make-up on arrival.' },
          { id: createId('pickup'), personId: castByRoleName('Detective'), time: '07:15', location: 'Hotel Astoria lobby' },
        ],
      },
      scheduleBlockIds: [bScene2.id, bMove.id, bPickups2.id],
    },
  ];

  const scheduleBlocks: ScheduleBlock[] = [bRehearsal, bScene1, bPickups1, bLunch, bScene2, bMove, bPickups2];

  const productionCalendarEvents: ProductionCalendarEvent[] = [
    { id: createId('event'), title: 'Prep & tech scout', startDate: isoFromToday(-4), endDate: isoFromToday(5), category: 'preproduction', status: 'in_progress', color: '#0ea5e9', notes: 'Location lock, set build, camera tests.' },
    { id: createId('event'), title: 'Principal photography', startDate: isoFromToday(7), endDate: isoFromToday(8), category: 'shoot', status: 'planned', color: '#059669' },
    { id: createId('event'), title: 'Post-production', startDate: isoFromToday(9), endDate: isoFromToday(28), category: 'post', status: 'planned', color: '#7c3aed' },
  ];

  const camA = 'Cam A';
  const camB = 'Cam B';
  const camC = 'Cam C';
  const rowMaster = createId('crow');
  const rowCoverage = createId('crow');
  const rowCloseups = createId('crow');
  const coverageMatrix: CoverageMatrix = {
    cameraIds: [camA, camB, camC],
    rowKeys: [rowMaster, rowCoverage, rowCloseups],
    rowLabels: {
      [rowMaster]: 'Blocking & master',
      [rowCoverage]: 'Dialogue coverage',
      [rowCloseups]: 'Reaction close-ups',
    },
    cells: {
      [rowMaster]: { [camA]: 'Wide master', [camB]: 'L-R over-shoulder' },
      [rowCoverage]: { [camA]: 'OTS Suspect', [camB]: 'OTS Sarah', [camC]: 'Insert: tape recorder' },
      [rowCloseups]: { [camB]: 'MCU Suspect', [camC]: 'MCU Sarah' },
    },
  };

  return {
    people,
    productionDays,
    scheduleBlocks,
    productionCalendarEvents,
    coverageMatrix,
    productionCompany: 'Lantern Sample Pictures',
    productionCompanyInfo: {
      address: '12 Backlot Avenue, Berlin',
      phone: '+49 30 555 0143',
      email: 'unit@lanternsample.example',
      website: 'lanternsample.example',
    },
    // Content that belongs to the shoot rather than to one day. Every call
    // sheet inherits it, which is what the standing block is for.
    standingCallSheet: {
      walkieChannels: 'Ch 1 Production · Ch 2 Camera · Ch 3 Grip & Electric · Ch 4 Art',
      unitBase: 'Backlot yard, Gate 4 — trucks, catering and green room',
      parking: 'Crew parking on Backlot Avenue; unit vehicles in the yard only.',
      nearestHospital: 'Charité Mitte, Charitéplatz 1 · +49 30 450 50',
      safetyNotes: 'Hi-vis in the yard. Cable ramps on every crossing. Medic on unit base.',
    },
    // A worked budget: the crew and cast above carry rate cards, so the only
    // things stored here are the equipment rates (keyed the way the master
    // equipment list groups gear) and the costs nothing else knows about.
    // Two performers deliberately have no rate, so the "not yet priced" block
    // demonstrates itself rather than rendering empty (plan §42).
    budget: {
      settings: { currency: 'EUR', defaultVatPercent: 17, weekDays: 5, contingencyPercent: 8 },
      equipmentRates: [
        { id: createId('rate'), key: 'camera:arri:arri alexa mini lf', label: 'ARRI Alexa Mini LF', amount: 420, basis: 'day' },
        { id: createId('rate'), key: 'lighting:aputure / arri:aputure 600d + light dome ii', label: 'Aputure 600d + Light Dome II', amount: 85, basis: 'day' },
        { id: createId('rate'), key: 'lighting:generic:astera titan tube', label: 'Astera Titan Tube', amount: 45, basis: 'day' },
        { id: createId('rate'), key: 'grip:dana dolly:universal track kit & 6ft aluminum rails', label: 'Dana Dolly Universal Track Kit', amount: 95, basis: 'day' },
        { id: createId('rate'), key: 'grip:sachtler / o’connor:o’connor 2575d / sachtler cine 30 fluid head', label: 'O’Connor 2575D fluid head', amount: 70, basis: 'day' },
      ],
      lines: [
        { id: createId('budget'), category: 'location', label: 'Kreuzberg Studio, Stage 2 — hire', amount: 1450, basis: 'day' },
        { id: createId('budget'), category: 'catering', label: 'Unit catering, per head', amount: 18, basis: 'day', quantity: 22, vatPercent: 3 },
        { id: createId('budget'), category: 'travel', label: 'Hotel Astoria — two performers, three nights', amount: 660, basis: 'flat', vatPercent: 3 },
        { id: createId('budget'), category: 'insurance', label: 'Production insurance & permits', amount: 1800, basis: 'flat', vatPercent: 0 },
        { id: createId('budget'), category: 'post', label: 'Offline edit and grade', amount: 7500, basis: 'flat' },
      ],
    },
  };
};

/**
 * Example data for the remaining module pages of a template project:
 * locations, run-of-show cues, the task board, mood boards and logistics.
 * Ships alongside `sampleScheduleMeta` so every page demonstrates how it works
 * (plan §42: a feature that renders empty teaches nothing). Takes the sample
 * people so tasks can show real assignees; ids are generated fresh per project.
 */
export interface SamplePlanningMeta {
  locations: Location[];
  runOfShowCues: RunOfShowCue[];
  taskBoards: TaskBoard[];
  tasks: Task[];
  moodBoards: MoodBoard[];
  logisticsContainers: LogisticsContainer[];
  packedItems: PackedItem[];
}

const crewIdsByRole = (people: Person[], role: string): string[] => {
  const id = people.find((p) => p.kind === 'crew' && p.role === role)?.id;
  return id ? [id] : [];
};

const isoTimestampDaysAgo = (days: number): string =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

/** Scout report and sketch photos for a sample location, or an empty photo list. */
const withSampleScout = (name: string): Pick<Location, 'referenceAssetIds' | 'scout'> => {
  const sample = sampleScoutFor(name);
  return sample ? { referenceAssetIds: [...sample.photoRefs], scout: sample.scout } : { referenceAssetIds: [] };
};

export const samplePlanningMeta = (people: Person[]): SamplePlanningMeta => {
  const locations: Location[] = [
    {
      id: createId('loc'),
      name: 'Riverside Diner',
      aliases: ['Day 1 diner'],
      type: 'location',
      address: '14 Riverside Promenade, Berlin',
      lat: 52.4979,
      lng: 13.4372,
      notes: 'Shoot after closing. Window booth by the north window; the practical neon sign stays on. Unit base in the rear lot (see Day 1 call sheet).',
      ...withSampleScout('Riverside Diner'),
    },
    {
      id: createId('loc'),
      name: 'Kreuzberg Studio, Stage 2',
      type: 'studio',
      address: 'Kohlfurter Strasse 41, Berlin',
      lat: 52.4966,
      lng: 13.4189,
      notes: 'Interrogation-room set for Day 2. Full blackout available, rigging grid at 6 m, dimmer room next to the loading dock.',
      ...withSampleScout('Kreuzberg Studio, Stage 2'),
    },
    {
      id: createId('loc'),
      name: 'Lantern Sample Pictures — production office',
      type: 'location',
      address: '12 Backlot Avenue, Berlin',
      lat: 52.5200,
      lng: 13.4050,
      notes: 'Production office and paperwork hub. Same address as the company contact on the call sheets.',
      referenceAssetIds: [],
    },
  ];

  const runOfShowCues: RunOfShowCue[] = [
    { id: createId('cue'), label: 'Welcome & cold open', plannedStart: '19:00', plannedDurationSeconds: 120, order: 0, lightingNotes: 'House half; stage wash to 30%.', cameraNotes: 'Wide on the crane, then a single on the host.', audioNotes: 'Music bed under the welcome VO.' },
    { id: createId('cue'), label: 'Interview: Sarah’s story', plannedDurationSeconds: 600, order: 1, cameraNotes: 'Two-shot to open, then slow push to MCU.', audioNotes: 'Lavaliers live from the top; handheld as backup.', stageNotes: 'Two chairs center, tape-recorder table camera-right.' },
    { id: createId('cue'), label: 'Live demo: the tape recorder', plannedDurationSeconds: 300, order: 2, cameraNotes: 'Cut to the insert cam on the close-up monitor.', stageNotes: 'Spare reels and batteries standing by in the prop drawer.', productionNotes: 'Host walks the demo; no presenter swap mid-cue.' },
    { id: createId('cue'), label: 'Guest Q&A', plannedDurationSeconds: 480, order: 3, audioNotes: 'Two handhelds from opposite aisles; runner relays questions.', productionNotes: 'Hard out at 20:20 regardless of queue length.' },
    { id: createId('cue'), label: 'Outro & thank-yous', plannedDurationSeconds: 180, order: 4, cameraNotes: 'Slow pull back to full stage.', videoNotes: 'Roll end credits over black.' },
  ];

  const column = (title: string, order: number, isDone?: boolean): TaskColumn => ({
    id: createId('column'),
    title,
    order,
    ...(isDone ? { isDone: true } : {}),
  });
  const colBacklog = column('Backlog', 0);
  const colTodo = column('To do', 1);
  const colInProgress = column('In progress', 2);
  const colReview = column('Review', 3);
  const colDone = column('Done', 4, true);

  const taskBoards: TaskBoard[] = [
    {
      id: createId('board'),
      title: 'Production prep',
      columns: [colBacklog, colTodo, colInProgress, colReview, colDone],
    },
  ];

  const nowIso = new Date().toISOString();
  const task = (
    title: string,
    columnId: string,
    order: number,
    extra: {
      priority?: TaskPriority;
      dueDate?: string;
      labels?: string[];
      assigneeIds?: string[];
      description?: string;
      checklist?: Task['checklist'];
      completedAt?: string;
    },
  ): Task => ({
    id: createId('task'),
    boardId: taskBoards[0].id,
    columnId,
    title,
    order,
    createdAt: nowIso,
    assigneeIds: extra.assigneeIds ?? [],
    labels: extra.labels ?? [],
    checklist: extra.checklist ?? [],
    ...(extra.priority ? { priority: extra.priority } : {}),
    ...(extra.description ? { description: extra.description } : {}),
    ...(extra.dueDate ? { dueDate: extra.dueDate } : {}),
    ...(extra.completedAt ? { completedAt: extra.completedAt } : {}),
  });

  const tasks: Task[] = [
    task('Scout & lock the riverside diner', colDone.id, 0, {
      priority: 'high',
      dueDate: isoFromToday(-1),
      labels: ['locations'],
      assigneeIds: crewIdsByRole(people, '1st Assistant Director'),
      description: 'Booth confirmed with the owner; parking and load-in noted in the Day 1 call sheet.',
      completedAt: isoTimestampDaysAgo(0.5),
    }),
    task('Insurance paperwork', colInProgress.id, 0, {
      priority: 'urgent',
      dueDate: isoFromToday(1),
      labels: ['paperwork', 'blocked'],
      assigneeIds: crewIdsByRole(people, '1st Assistant Director'),
      description: 'Blocked: waiting on the broker for the studio certificate before Day 1.',
      checklist: [
        { id: createId('check'), text: 'Confirm equipment rider values', done: true },
        { id: createId('check'), text: 'Certificate of insurance for the studio', done: false },
        { id: createId('check'), text: 'Add the studio as additional insured', done: false },
      ],
    }),
    task('Camera tests for the interrogation look', colInProgress.id, 1, {
      priority: 'high',
      dueDate: isoFromToday(2),
      labels: ['camera'],
      assigneeIds: crewIdsByRole(people, 'Director of Photography'),
      description: 'Low-key single-source setup on Stage 2; compare hard blind slats vs. soft top light.',
    }),
    task('Order catering for Day 1', colTodo.id, 0, {
      priority: 'normal',
      dueDate: isoFromToday(4),
      labels: ['catering', 'day-1'],
      assigneeIds: crewIdsByRole(people, 'Gaffer'),
    }),
    task('Review camera-test selects', colReview.id, 0, {
      priority: 'normal',
      dueDate: isoFromToday(3),
      labels: ['camera', 'review'],
      assigneeIds: crewIdsByRole(people, 'Director'),
    }),
    task('Wrap gifts: collect quotes', colBacklog.id, 0, {
      priority: 'low',
      labels: ['wrap'],
    }),
  ];

  const moodBoards: MoodBoard[] = (() => {
    const section = (title: string, order: number): MoodBoardSection => ({ id: createId('section'), title, order });
    const colorLight = section('Colour & light', 0);
    const cameraDetails = section('Camera & details', 1);
    const card = (cardSectionId: string, order: number, cardTags: string[], extra: Partial<Pick<MoodBoardCard, 'caption' | 'colorNotes' | 'lensNotes' | 'lightingNotes' | 'notes'>>): MoodBoardCard => ({
      id: createId('card'),
      tags: cardTags,
      sectionId: cardSectionId,
      order,
      ...(extra.caption ? { caption: extra.caption } : {}),
      ...(extra.colorNotes ? { colorNotes: extra.colorNotes } : {}),
      ...(extra.lensNotes ? { lensNotes: extra.lensNotes } : {}),
      ...(extra.lightingNotes ? { lightingNotes: extra.lightingNotes } : {}),
      ...(extra.notes ? { notes: extra.notes } : {}),
    });
    return [
      {
        id: createId('board'),
        title: 'Look & feel',
        sections: [colorLight, cameraDetails],
        cards: [
          card(colorLight.id, 0, ['night', 'rain', 'neon'], {
            caption: 'Neon rain on glass',
            colorNotes: 'Teal against sodium orange.',
            lightingNotes: 'Practical neon signs only; wet down the street.',
          }),
          card(colorLight.id, 1, ['noir', 'low-key'], {
            caption: 'Interrogation room, single hard source',
            colorNotes: 'Near-monochrome, deep shadows.',
            lightingNotes: 'Hard key through venetian blinds; negative fill camera-left.',
          }),
          card(cameraDetails.id, 0, ['diner', 'dusk'], {
            caption: 'Diner window booth at dusk',
            colorNotes: 'Tungsten amber against blue hour.',
            lensNotes: '40 mm close focus; let the window flare.',
          }),
          card(cameraDetails.id, 1, ['props', 'insert'], {
            caption: 'Tape-recorder insert',
            lensNotes: '100 mm macro, shallow.',
            notes: 'Top light, slow rack to the reels.',
          }),
        ],
        collage: { mode: 'grid', columns: 2, showCaptions: true },
      },
    ];
  })();

  const camCase = createId('container');
  const lightCase = createId('container');
  const logisticsContainers: LogisticsContainer[] = [
    {
      id: camCase,
      kind: 'case',
      name: 'Camera case A',
      tareWeightKg: 4.2,
      maxPayloadKg: 15,
      usableVolumeLiters: 58,
      notes: 'Foam inserts for the body and the zoom set.',
    },
    {
      id: lightCase,
      kind: 'case',
      name: 'Lighting case B',
      tareWeightKg: 7.6,
      maxPayloadKg: 25,
      usableVolumeLiters: 112,
      notes: 'Stands ride in the lid compartment.',
    },
  ];

  const packedItems: PackedItem[] = [
    { id: createId('packed'), containerId: camCase, label: 'Camera body', quantity: 1, unitWeightKg: 1.35, packedVolumeLiters: 5.5 },
    { id: createId('packed'), containerId: camCase, label: 'Zoom lens set', quantity: 1, unitWeightKg: 2.9, packedVolumeLiters: 7 },
    { id: createId('packed'), containerId: camCase, label: 'Batteries', quantity: 4, unitWeightKg: 0.21 },
    { id: createId('packed'), containerId: camCase, label: 'Media cards', quantity: 6 },
    { id: createId('packed'), containerId: lightCase, label: 'LED panel', quantity: 2, unitWeightKg: 3.2, packedVolumeLiters: 13, volumeIsEstimate: true },
    { id: createId('packed'), containerId: lightCase, label: 'Light stands', quantity: 3, unitWeightKg: 1.1 },
    { id: createId('packed'), containerId: lightCase, label: 'Gel & diffusion kit', quantity: 1 },
  ];

  return {
    locations,
    runOfShowCues,
    taskBoards,
    tasks,
    moodBoards,
    logisticsContainers,
    packedItems,
  };
};

/**
 * Example technical data for a template project: the studio rig for Day 2 and
 * the distribution feeding it. Ships alongside {@link sampleScheduleMeta} and
 * {@link samplePlanningMeta} so the Rigging and Power pages demonstrate how
 * they work instead of opening empty (plan §42).
 *
 * Every figure is an explicit planning input — nothing is inferred from a model
 * name (rule 28) — and one consumer deliberately has NO wattage so the
 * "unknown is excluded, never counted as 0" behaviour is visible in the sample
 * (rule 13). Planning aid only, not an electrical or structural design
 * (rule 15).
 */
export interface SampleTechnicalMeta {
  trussProfiles: TrussProfile[];
  trussElements: TrussElement[];
  suspendedLoads: SuspendedLoad[];
  riggingItems: RiggingItem[];
  powerPlan: PowerPlan & { consumers: PowerConsumer[] };
}

export const sampleTechnicalMeta = (): SampleTechnicalMeta => {
  const boxProfile: TrussProfile = {
    id: createId('trussprofile'),
    manufacturer: 'Generic',
    model: '300 mm box truss, 3 m bay',
    geometry: 'box',
    lengthMm: 3000,
    widthMm: 300,
    heightMm: 300,
    selfWeightKg: 22,
    source: { provider: 'manual', version: 'sample data', license: 'example only' },
  };

  const gridUpstage: TrussElement = {
    id: createId('truss'),
    label: 'Grid A — upstage',
    profileId: boxProfile.id,
    x: 240,
    y: 180,
    rotation: 0,
  };
  const gridDownstage: TrussElement = {
    id: createId('truss'),
    label: 'Grid B — downstage',
    profileId: boxProfile.id,
    x: 240,
    y: 460,
    rotation: 0,
  };

  const suspendedLoads: SuspendedLoad[] = [
    { id: createId('load'), trussElementId: gridUpstage.id, label: 'LED panel + yoke', weightKg: 11.5, quantity: 2, source: 'manual' },
    { id: createId('load'), trussElementId: gridUpstage.id, label: 'Overhead diffusion frame', weightKg: 6, quantity: 1, source: 'manual' },
    { id: createId('load'), trussElementId: gridDownstage.id, label: 'Fresnel + safety bond', weightKg: 8.2, quantity: 2, source: 'manual' },
    // Weight unknown on purpose: the rig report must show it as unknown rather
    // than quietly treating the hang as weightless.
    { id: createId('load'), trussElementId: gridDownstage.id, label: 'Practical neon sign (weight TBC)', quantity: 1, source: 'unknown' },
  ];

  const riggingItems: RiggingItem[] = [
    { id: createId('rig'), kind: 'motor', trussElementId: gridUpstage.id, positionMm: 300, capacityKg: 250, label: 'Chain hoist SL' },
    { id: createId('rig'), kind: 'motor', trussElementId: gridUpstage.id, positionMm: 2700, capacityKg: 250, label: 'Chain hoist SR' },
    { id: createId('rig'), kind: 'hang_point', trussElementId: gridDownstage.id, positionMm: 500, label: 'Grid clamp — house steel' },
    { id: createId('rig'), kind: 'safety', trussElementId: gridDownstage.id, label: 'Safety bonds on every fixture', notes: 'Checked by the key grip before each shooting day.' },
  ];

  const distro: PowerSource = {
    id: createId('psrc'),
    name: 'Stage 2 distro (3-phase)',
    kind: 'three_phase_400v_63a',
    voltageV: 230,
    ampsPerPhaseA: 63,
    phases: 3,
    notes: 'Phase voltage is line-to-neutral; the 400 V figure is line-to-line.',
  };

  const circuitKey: PowerCircuit = { id: createId('pcirc'), name: 'C1 — key side', sourceId: distro.id, maxAmperesA: 16, consumerIds: [], phaseLeg: 1 };
  const circuitFill: PowerCircuit = { id: createId('pcirc'), name: 'C2 — fill & backlight', sourceId: distro.id, maxAmperesA: 16, consumerIds: [], phaseLeg: 2 };
  const circuitPractical: PowerCircuit = { id: createId('pcirc'), name: 'C3 — practicals & video village', sourceId: distro.id, maxAmperesA: 16, consumerIds: [], phaseLeg: 3 };

  const powerConsumers: PowerConsumer[] = [
    { id: createId('pcons'), name: 'LED panel — key', quantity: 1, powerWattsOverride: 1200, circuitId: circuitKey.id, trussElementId: gridUpstage.id, distroZone: 'Stage left' },
    { id: createId('pcons'), name: 'LED panel — soft top', quantity: 1, powerWattsOverride: 650, circuitId: circuitKey.id, trussElementId: gridUpstage.id, distroZone: 'Stage left' },
    { id: createId('pcons'), name: 'Fresnel — backlight', quantity: 2, powerWattsOverride: 1000, circuitId: circuitFill.id, trussElementId: gridDownstage.id, distroZone: 'Stage right' },
    { id: createId('pcons'), name: 'Practical table lamp', quantity: 1, powerWattsOverride: 60, circuitId: circuitPractical.id, distroZone: 'Floor' },
    { id: createId('pcons'), name: 'Video village (monitors + recorder)', quantity: 1, powerWattsOverride: 320, circuitId: circuitPractical.id, distroZone: 'Video village' },
    // No wattage on purpose — shows as "excluded from totals", never as 0 W.
    { id: createId('pcons'), name: 'Hired haze machine (draw TBC)', quantity: 1, circuitId: circuitPractical.id, distroZone: 'Floor' },
  ];

  return {
    trussProfiles: [boxProfile],
    trussElements: [gridUpstage, gridDownstage],
    suspendedLoads,
    riggingItems,
    powerPlan: {
      sources: [distro],
      circuits: [circuitKey, circuitFill, circuitPractical],
      consumers: powerConsumers,
    },
  };
};

/**
 * Cast the sample production: link each script character to the sample actor
 * playing them, matched by the character name quoted in the actor's role.
 * Characters the screenplay has but nobody is cast for simply stay uncast —
 * casting is never invented.
 */
export const sampleCastAssignments = (
  characters: readonly Character[],
  people: readonly Person[],
): CastAssignment[] => {
  const assignments: CastAssignment[] = [];
  for (const character of characters) {
    const name = character.canonicalName.trim().toLowerCase();
    const actor = people.find(
      (person) => person.kind === 'cast' && (person.role ?? '').toLowerCase().includes(`"${name}"`),
    );
    if (!actor) continue;
    assignments.push({
      id: createId('cast'),
      characterId: character.id,
      personId: actor.id,
      castNumber: assignments.length + 1,
    });
  }
  return assignments;
};

/**
 * Fill an EXISTING project with the example production data it is missing.
 *
 * The full example dataset only lands when a project is created from a
 * template. A project started empty — or created before a module existed — has
 * no way to see what the Schedule, Crew, Rigging or Power pages are for. This
 * builds the patch that fills those gaps.
 *
 * Strictly additive: a collection that already has anything in it is left
 * completely alone, and the returned patch only contains keys that were empty.
 * Nothing the user made is ever overwritten or merged into.
 */
export interface ExampleFillResult {
  /** Project patch to apply; empty when nothing was missing. */
  patch: Partial<Project>;
  /** Human-readable names of what was filled, for the confirmation message. */
  filled: string[];
}

/** A collection counts as present when it exists and holds at least one item. */
const hasItems = (value: unknown): boolean => Array.isArray(value) && value.length > 0;

/**
 * Example paperwork for the sample production: a costume fitting and a travel
 * day marked by hand on the DOOD, and a Day 1 Exhibit G sheet whose second
 * performer had lunch called late, so the meal-penalty warning shows.
 */
export const samplePaperwork = (input: {
  characters: readonly Character[];
  days: readonly { id: string }[];
  castAssignments: readonly CastAssignment[];
  people: readonly Person[];
}): {
  doodOverrides: DoodOverride[];
  performerTimeReports: import('../domain/reports').PerformerTimeReport[];
  productionReportNotes: import('../domain/reports').ProductionReportNotes[];
} => {
  const named = (name: string) => input.characters.find((character) => character.canonicalName === name);
  const doodOverrides: DoodOverride[] = [];
  if (input.days.length >= 2) {
    const detective = named('DETECTIVE');
    if (detective) doodOverrides.push({ rowId: detective.id, dayId: input.days[0].id, status: 'fitting' });
    const alex = named('ALEX');
    if (alex) doodOverrides.push({ rowId: alex.id, dayId: input.days[1].id, status: 'travel' });
  }
  const times: Record<string, Partial<PerformerTimeEntry>> = {
    ALEX: { reportMakeup: '07:00', reportOnSet: '08:00', meal1Out: '13:00', meal1In: '13:30', dismissOnSet: '18:30', dismissMakeup: '18:45', outfits: 1, initials: 'ML' },
    SARAH: { reportMakeup: '07:30', reportOnSet: '08:30', meal1Out: '13:50', meal1In: '14:20', dismissOnSet: '19:00', dismissMakeup: '19:15', outfits: 2, initials: 'AH' },
  };
  const entries: PerformerTimeEntry[] = [];
  for (const [name, values] of Object.entries(times)) {
    const character = named(name);
    if (!character) continue;
    const assignment = input.castAssignments.find((candidate) => candidate.characterId === character.id);
    const person = assignment ? input.people.find((candidate) => candidate.id === assignment.personId) : undefined;
    entries.push({
      id: createId('exg'),
      name: person?.displayName ?? name,
      role: name,
      characterId: character.id,
      ...(person ? { personId: person.id } : {}),
      ...(assignment ? { castNumber: assignment.castNumber } : {}),
      status: 'SWF',
      ...values,
    });
  }
  const performerTimeReports = input.days.length > 0 && entries.length > 0
    ? [{ id: createId('exhibitg'), dayId: input.days[0].id, entries, preparedBy: '2nd AD', notes: 'Example sheet — SARAH’s lunch was called late.' }]
    : [];
  const productionReportNotes = input.days.length > 0
    ? [{
        dayId: input.days[0].id,
        delays: 'Example — 25 min lost at 10:40 re-rigging the practical in the living room.',
        accidents: 'None',
        notes: 'Example — SARAH’s lunch called late (see time report). Scene 1 completed.',
        preparedBy: '2nd AD',
      }]
    : [];
  return { doodOverrides, performerTimeReports, productionReportNotes };
};

export const buildExampleProductionFill = (project: Project): ExampleFillResult => {
  const rawSchedule = sampleScheduleMeta();
  /** Resolve bundled stable ids onto a template that was cloned with fresh ids. */
  const targetSetupFor = (templateId: string) => {
    const template = SAMPLE_SCENES.find((setup) => setup.id === templateId);
    if (!template) return undefined;
    const active = project.setups.find((setup) => setup.id === project.activeSetupId);
    if (active?.sceneNumber === template.sceneNumber) return active;
    return project.setups.find((setup) => setup.id === templateId)
      ?? [...project.setups].reverse().find((setup) =>
        setup.sceneNumber === template.sceneNumber && setup.name === template.name,
      )
      ?? [...project.setups].reverse().find((setup) => setup.sceneNumber === template.sceneNumber);
  };
  const scheduleBlocks = rawSchedule.scheduleBlocks.map((block): ScheduleBlock => {
    if (block.kind === 'setup') {
      const target = targetSetupFor(block.setupId);
      return target ? { ...block, setupId: target.id } : block;
    }
    if (block.kind !== 'shots') return block;
    return {
      ...block,
      shotIds: block.shotIds.map((shotId) => {
        const template = SAMPLE_SCENES.find((setup) => setup.shots.some((shot) => shot.id === shotId));
        const sourceShot = template?.shots.find((shot) => shot.id === shotId);
        const target = template ? targetSetupFor(template.id) : undefined;
        return target?.shots.find((shot) => shot.shotNumber === sourceShot?.shotNumber)?.id ?? shotId;
      }),
    };
  });
  const schedule = { ...rawSchedule, scheduleBlocks };
  const planning = samplePlanningMeta(schedule.people);
  const technical = sampleTechnicalMeta();

  const patch: Partial<Project> = {};
  const filled: string[] = [];

  const fillArray = <K extends keyof Project>(key: K, value: Project[K], label: string): void => {
    if (hasItems(project[key])) return;
    patch[key] = value;
    if (!filled.includes(label)) filled.push(label);
  };

  // People first: tasks and pick-ups reference them, so they must land together
  // or not at all — a task assigned to a person who was not added would dangle.
  const peopleMissing = !hasItems(project.people);
  if (peopleMissing) {
    patch.people = schedule.people;
    filled.push('crew & cast');
  }

  // The screenplay, template actors and casting form one chain. Fill every
  // missing link together so setup/shot strips resolve pages and cast now.
  if (project.scriptLines?.length) {
    const derived = deriveScriptBreakdown(
      project.scriptLines,
      project.characters ?? [],
      project.locations ?? [],
    );
    const templateSceneNumbers = new Set(
      SAMPLE_SCENES.filter((template) => project.setups.some((setup) =>
        setup.sceneNumber === template.sceneNumber && setup.scriptPage === template.scriptPage,
      )).map((template) => template.sceneNumber),
    );
    const scenes = derived.scenes.map((scene) =>
      scene.pageLengthEighths === undefined && templateSceneNumbers.has(scene.sceneNumber)
        ? { ...scene, pageLengthEighths: samplePageEighths(scene.sceneNumber) }
        : scene,
    );
    const existingScenes = project.scriptScenes ?? [];
    patch.characters = derived.characters;
    patch.scriptScenes = scenes.map((scene) => {
      const existing = existingScenes.find((candidate) => candidate.id === scene.id);
      return {
        ...scene,
        ...existing,
        characterIds: scene.characterIds,
        pageLengthEighths: existing?.pageLengthEighths ?? scene.pageLengthEighths,
      };
    });
    if (
      !hasItems(project.scriptScenes)
      || project.scriptScenes!.some((scene) =>
        scene.pageLengthEighths === undefined && templateSceneNumbers.has(scene.sceneNumber),
      )
    ) {
      filled.push('script schedule metadata');
    }

    const castPeople = peopleMissing ? schedule.people : project.people ?? [];
    if (!hasItems(project.castAssignments)) {
      const assignments = sampleCastAssignments(derived.characters, castPeople);
      if (assignments.length) {
        patch.castAssignments = assignments;
        filled.push('cast assignments');
      }
    }

    const byName = new Map(
      derived.characters.map((character) => [character.canonicalName.trim().toUpperCase(), character] as const),
    );
    let linkedActors = false;
    const setups = project.setups.map((setup) => ({
      ...setup,
      elements: setup.elements.map((element) => {
        if (element.type !== 'actor' || element.characterId) return element;
        const actor = element as import('../types').ActorElement;
        const character = byName.get((actor.characterName ?? actor.name ?? '').trim().toUpperCase());
        if (!character) return element;
        linkedActors = true;
        return { ...actor, characterId: character.id, characterName: character.canonicalName };
      }),
    }));
    if (linkedActors) {
      patch.setups = setups;
      filled.push('template cast links');
    }
  }

  fillArray('productionDays', schedule.productionDays, 'shooting days & call sheets');
  fillArray('scheduleBlocks', schedule.scheduleBlocks, 'shooting days & call sheets');
  fillArray('productionCalendarEvents', schedule.productionCalendarEvents, 'production calendar');
  fillArray('locations', planning.locations, 'locations');
  fillArray('runOfShowCues', planning.runOfShowCues, 'run of show');
  fillArray('taskBoards', planning.taskBoards, 'task board');
  fillArray('tasks', planning.tasks, 'task board');
  fillArray('moodBoards', planning.moodBoards, 'mood board');
  fillArray('logisticsContainers', planning.logisticsContainers, 'logistics');
  fillArray('packedItems', planning.packedItems, 'logistics');
  fillArray('trussProfiles', technical.trussProfiles, 'rigging');
  fillArray('trussElements', technical.trussElements, 'rigging');
  fillArray('suspendedLoads', technical.suspendedLoads, 'rigging');
  fillArray('riggingItems', technical.riggingItems, 'rigging');

  // Tasks and pick-ups only make sense with the people they reference. When the
  // project already had its own crew, drop the parts that point at ours.
  if (!peopleMissing) {
    if (patch.tasks) patch.tasks = patch.tasks.map((task) => ({ ...task, assigneeIds: [] }));
    if (patch.productionDays) {
      patch.productionDays = patch.productionDays.map((day) =>
        day.callSheet?.pickups
          ? { ...day, callSheet: { ...day.callSheet, pickups: undefined } }
          : day,
      );
    }
  }

  // Elements are tagged against the project's OWN script lines. A project
  // carrying a different screenplay matches nothing and gets nothing, which is
  // right: an element pointing at a line id from another script is worse than
  // no element at all.
  if (!hasItems(project.breakdownItems)) {
    const elements = sampleBreakdownItems(project.scriptLines ?? []);
    if (elements.length > 0) {
      patch.breakdownItems = elements;
      filled.push('script breakdown elements');
    }
  }

  // A project already holding the original sample breakdown still gets the
  // stunt and background elements, so the DOOD shows its sections.
  if (hasItems(project.breakdownItems) && !project.breakdownItems!.some((item) => LATER_SAMPLE_CATEGORIES.has(item.category))) {
    let items = project.breakdownItems!;
    for (const tag of SAMPLE_BREAKDOWN_TAGS.filter((entry) => LATER_SAMPLE_CATEGORIES.has(entry.category))) {
      const line = (project.scriptLines ?? []).find((candidate) => candidate.text.includes(tag.from));
      if (line) items = tagBreakdownItem(items, { category: tag.category, name: tag.name, notes: tag.notes, scriptLineIds: [line.id] });
    }
    if (items !== project.breakdownItems) {
      patch.breakdownItems = items;
      filled.push('stunt & background elements');
    }
  }

  // Scouting reports on the sample locations a project already has.
  if (hasItems(project.locations) && !project.locations!.some((location) => location.scout)) {
    let changed = false;
    const locations = project.locations!.map((location) => {
      if ((location.referenceAssetIds ?? []).length > 0) return location;
      const sample = sampleScoutFor(location.name);
      if (!sample) return location;
      changed = true;
      return { ...location, referenceAssetIds: [...sample.photoRefs], scout: sample.scout };
    });
    if (changed) {
      patch.locations = locations;
      filled.push('location scouting');
    }
  }

  // Sketch storyboards on the example shots when nothing has been boarded yet.
  const sampleNumbers = new Set(SAMPLE_SCENES.map((template) => template.sceneNumber));
  const anyBoards = project.setups.some((setup) => setup.shots.some((shot) =>
    !!shot.storyboardImage || Object.values(shot.storyboardFrames ?? {}).some((frame) => frame?.image)));
  if (!anyBoards) {
    const base = patch.setups ?? project.setups;
    let boarded = false;
    const setups = base.map((setup) => {
      if (!sampleNumbers.has(setup.sceneNumber) || setup.shots.length === 0) return setup;
      boarded = true;
      return { ...setup, shots: withSampleStoryboards(setup.shots) };
    });
    if (boarded) {
      patch.setups = setups;
      filled.push('storyboard sketches');
    }
  }

  // Paperwork examples: hand-entered DOOD cells and a Day 1 time sheet.
  const paperwork = samplePaperwork({
    characters: patch.characters ?? project.characters ?? [],
    days: patch.productionDays ?? project.productionDays ?? [],
    castAssignments: patch.castAssignments ?? project.castAssignments ?? [],
    people: patch.people ?? project.people ?? [],
  });
  if (!hasItems(project.doodOverrides) && paperwork.doodOverrides.length) {
    patch.doodOverrides = paperwork.doodOverrides;
    filled.push('day out of days');
  }
  if (!hasItems(project.performerTimeReports) && paperwork.performerTimeReports.length) {
    patch.performerTimeReports = paperwork.performerTimeReports;
    filled.push('performer time report');
  }
  if (!hasItems(project.productionReportNotes) && paperwork.productionReportNotes.length) {
    patch.productionReportNotes = paperwork.productionReportNotes;
    filled.push('production report notes');
  }

  // Standing content is production-level, so it fills only when the project
  // has none — never merged field by field, which would leave a half-inherited
  // sheet nobody chose.
  if (!hasStandingContent(project.standingCallSheet)) {
    patch.standingCallSheet = schedule.standingCallSheet;
    filled.push('standing call-sheet content');
  }

  if (!project.coverageMatrix || project.coverageMatrix.rowKeys.length === 0) {
    patch.coverageMatrix = schedule.coverageMatrix;
    filled.push('coverage matrix');
  }

  if (!project.powerPlan || project.powerPlan.sources.length === 0) {
    patch.powerPlan = technical.powerPlan;
    filled.push('power plan');
  }

  if (!hasItems(project.connectionDiagrams)) {
    patch.connectionDiagrams = [createExampleConnectionDiagram()];
    filled.push('technical connections');
  }

  return { patch, filled };
};
