/**
 * Two bundled example productions that show the whole workflow: a narrative
 * short (built on the example scenes) and a brand film for a client. Every
 * call mints fresh ids, so opening one twice gives two independent projects.
 */
import type { Project } from '../types';
import { parseScreenplay } from '../components/script/screenplayParser';
import { CAMERA_COLOR_PALETTE } from '../constants/presets';
import { createId } from '../domain/ids';
import { deriveScriptBreakdown } from '../domain/script/logic';
import { buildShotForSetup } from '../domain/shots/createShot';
import { BEAT_HEIGHT } from '../domain/story/logic';
import type { StoryBoard } from '../domain/story/types';
import { followingDayAfterLast, todayIso } from '../domain/scheduling';
import { blankSetup, createProject } from './projectLibrary';

export type ExampleKind = 'short' | 'brand';

export const EXAMPLE_PROJECTS: ReadonlyArray<{ id: ExampleKind; label: string }> = [
  { id: 'short', label: 'Short film' },
  { id: 'brand', label: 'Brand film' },
];

const inDays = (days: number): string => {
  const date = new Date(`${todayIso()}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

interface BeatSpec { title: string; notes: string; sceneIds?: string[]; characterIds?: string[] }

/** Three acts side by side, their beats chained cause to effect. */
const storyBoardOf = (logline: string, acts: Array<{ title: string; beats: BeatSpec[] }>): StoryBoard => {
  const board: StoryBoard = { logline, acts: [], beats: [], links: [] };
  acts.forEach((act, column) => {
    const x = column * 280;
    board.acts.push({ id: createId('storyact'), title: act.title, x, y: 0, width: 256, height: 420 });
    act.beats.forEach((beat, row) => board.beats.push({ id: createId('beat'), x: x + 24, y: 48 + row * (BEAT_HEIGHT + 24), ...beat }));
  });
  board.links = board.beats.slice(1).map((beat, index) => ({ id: createId('storylink'), from: board.beats[index].id, to: beat.id }));
  const last = board.beats[board.beats.length - 1];
  if (last) last.endsThread = true;
  return board;
};

const buildShortFilm = (): Project => {
  const project = createProject({ title: 'Example short — The Long Night', withSampleScenes: true, projectType: 'fiction' });
  const scenes = project.scriptScenes ?? [];
  const characters = project.characters ?? [];
  const named = (name: string) => characters.find((character) => character.canonicalName === name);
  const logline = 'A couple’s quiet argument and a detective’s interrogation turn out to be the same night.';
  const onCamera = (project.castAssignments ?? []).flatMap((assignment) => {
    const person = project.people?.find((candidate) => candidate.id === assignment.personId);
    return person
      ? [{ id: createId('oncamera'), name: person.displayName, role: 'Performer', personId: person.id, release: 'requested' as const }]
      : [];
  });
  if (onCamera[0]) Object.assign(onCamera[0], { release: 'signed', signedOn: todayIso() });
  const profile = (name: string, age: string, description: string, arc: string) => {
    const character = named(name);
    return character ? [{ characterId: character.id, age, description, arc }] : [];
  };
  const scene = (index: number) => (scenes[index] ? [scenes[index].id] : []);

  return {
    ...project,
    storyBoard: storyBoardOf(logline, [
      { title: 'Act 1 — The room', beats: [
        { title: 'Something is unsaid', notes: 'Rain, a packed bag, nobody sits down.', sceneIds: scene(0) },
        { title: 'She leaves', notes: 'The argument ends without an answer.' },
      ] },
      { title: 'Act 2 — The stairwell', beats: [
        { title: 'A woman is found', notes: 'The night is reframed.', sceneIds: scene(1) },
        { title: 'The alibi cracks', notes: 'Each answer is a little later than the last.' },
      ] },
      { title: 'Act 3 — Morning', beats: [
        { title: 'The brother’s name', notes: 'The question from the first room finally has an owner.' },
      ] },
    ]),
    brief: {
      goal: 'A festival-ready short of under ten minutes.',
      audience: 'Short-film festivals and the crew’s next financiers.',
      keyMessage: logline,
      concept: 'Two rooms, one night. The first is warm and handheld, the second hard-lit and locked off.',
      deliveryDate: inDays(75),
    },
    characterProfiles: [
      ...profile('SARAH', '34', 'Precise, tired, already decided.', 'From asking to knowing.'),
      ...profile('ALEX', '36', 'Charming until cornered.', 'Deflects, then runs out of places to go.'),
      ...profile('DETECTIVE', '52', 'Patient. Lets silence do the work.', 'Starts certain and ends doubting.'),
    ],
    worldNotes: [
      { id: createId('world'), title: 'Weather', body: 'It rains from the first frame until the last scene, where it has just stopped.' },
      { id: createId('world'), title: 'Colour', body: 'Tungsten indoors, sodium outside. No pure white.' },
    ],
    referenceLinks: [{ id: createId('reflink'), title: 'Lighting reference notes', url: 'https://en.wikipedia.org/wiki/Low-key_lighting', note: 'For the interrogation.' }],
    onCamera,
    interviews: [{
      id: createId('interview'),
      name: 'Director — behind the scenes',
      role: 'Director',
      questions: [
        { id: createId('question'), section: 'The idea', text: 'Where did the two rooms come from?', mustAsk: true },
        { id: createId('question'), section: 'The shoot', text: 'What changed once you saw the actors in the space?' },
      ],
    }],
    deliverables: [
      { id: createId('deliverable'), title: 'Festival master', aspect: '2.39:1', durationSeconds: 540, status: 'todo', dueDate: inDays(75) },
      { id: createId('deliverable'), title: 'Teaser', aspect: '9:16', durationSeconds: 30, status: 'todo', dueDate: inDays(60) },
    ],
  };
};

const BRAND_SCRIPT = `INT. BAKERY - DAY

Before sunrise. NINA turns the first loaf out of its tin.

NINA
My grandmother said you can hear when it is ready.

EXT. MARKET STREET - DAY

The shutter goes up. A short queue is already waiting.

NINA
So we never set a timer for that part.
`;

const buildBrandFilm = (): Project => {
  const base = createProject({ title: 'Example brand film — Morrow Bakery', projectType: 'brand', emptyStage: true });
  const lines = parseScreenplay(BRAND_SCRIPT, 'brand.fountain');
  const derived = deriveScriptBreakdown(lines);
  const sceneIds = derived.scenes.map((scene) => scene.id);
  const nina = derived.characters[0];

  const setup = (sceneNumber: string, name: string, location: string, shots: Array<[string, 'WS' | 'MS' | 'CU' | 'ECU', number]>) => {
    const host = { ...blankSetup(sceneNumber, name), location, elements: [], shots: [] } as ReturnType<typeof blankSetup>;
    for (const [shotName, shotSize, lensMm] of shots) {
      const built = buildShotForSetup({
        setup: host,
        shotId: createId('shot'),
        cameraId: createId('cam'),
        cameraColors: CAMERA_COLOR_PALETTE,
        shotData: { name: shotName, shotSize, lensMm, framingDescription: shotName },
      });
      host.shots = [...host.shots, built.shot];
      if (built.camera) host.elements = [...host.elements, built.camera];
    }
    return host;
  };
  const setups = [
    setup('1', 'Bakery', 'INT. BAKERY - DAY', [['Hands turn out the first loaf', 'CU', 50], ['Nina at the oven', 'MS', 35], ['Crust, listening', 'ECU', 85]]),
    setup('2', 'Market street', 'EXT. MARKET STREET - DAY', [['Shutter goes up', 'WS', 24], ['First customer', 'MS', 35]]),
  ];

  const people = [
    { id: createId('person'), displayName: 'Nina Morrow', kind: 'client' as const, role: 'Owner', email: 'nina@morrow.example' },
    { id: createId('person'), displayName: 'Sam Ortiz', kind: 'crew' as const, department: 'Direction', role: 'Director', email: 'sam@studio.example' },
  ];
  const blocks = setups.map((entry) => ({ id: createId('block'), kind: 'setup' as const, setupId: entry.id, estimatedMinutes: 150 }));
  const move = { id: createId('block'), kind: 'manual' as const, label: 'Company move to the street', manualType: 'move' as const, estimatedMinutes: 20 };
  const onCameraId = createId('oncamera');

  return {
    ...base,
    director: 'Sam Ortiz',
    productionCompany: 'Morrow Bakery',
    setups,
    activeSetupId: setups[0].id,
    avScriptRows: [],
    scriptTitle: 'Made by ear',
    scriptText: BRAND_SCRIPT,
    scriptLines: lines,
    characters: derived.characters,
    scriptScenes: derived.scenes,
    people,
    scheduleBlocks: [blocks[0], move, blocks[1]],
    productionDays: [{ id: createId('day'), name: 'Day 1', date: followingDayAfterLast([]), crewCall: '05:30', plannedWrap: '13:00', scheduleBlockIds: [blocks[0].id, move.id, blocks[1].id] }],
    storyBoard: storyBoardOf('Bread that is finished by ear, not by clock.', [
      { title: 'Hook', beats: [{ title: 'The sound of a crust', notes: 'Open on audio before picture.', sceneIds: [sceneIds[0]] }] },
      { title: 'Proof', beats: [{ title: 'Nina explains the rule', notes: 'One line, to the oven, not to camera.', ...(nina ? { characterIds: [nina.id] } : {}) }] },
      { title: 'Payoff', beats: [{ title: 'The street is waiting', notes: 'The queue says what we will not.', sceneIds: [sceneIds[1]] }] },
    ]),
    brief: {
      client: 'Morrow Bakery',
      contactName: 'Nina Morrow',
      contactPersonId: people[0].id,
      goal: 'Bring first-time customers to the Saturday market.',
      audience: 'People who live within a short walk, 25–55.',
      keyMessage: 'Bread that is finished by ear, not by clock.',
      concept: 'One morning, no voice-over. The bakery’s own sounds carry the film.',
      deliveryDate: inDays(30),
      brandColors: ['#7a3b1d', '#f2e2c4'],
      approval: { by: 'Nina Morrow', date: todayIso() },
    },
    worldNotes: [{ id: createId('world'), title: 'Tone', body: 'Warm, unhurried, never cute. Real customers, no extras.' }],
    referenceLinks: [{ id: createId('reflink'), title: 'Sound-led food films', url: 'https://en.wikipedia.org/wiki/ASMR', note: 'For the opening.' }],
    onCamera: [
      { id: onCameraId, name: 'Nina Morrow', role: 'Owner', organisation: 'Morrow Bakery', personId: people[0].id, release: 'signed', signedOn: todayIso() },
      { id: createId('oncamera'), name: 'Saturday queue', isGroup: true, release: 'notice', note: 'Filming notice on the door.' },
    ],
    interviews: [{
      id: createId('interview'),
      name: 'Nina Morrow',
      role: 'Owner',
      onCameraId,
      questions: [
        { id: createId('question'), section: 'The beginning', text: 'Who taught you to bake?', mustAsk: true },
        { id: createId('question'), section: 'The craft', text: 'How do you know a loaf is ready?', mustAsk: true },
        { id: createId('question'), section: 'The street', text: 'What does Saturday morning feel like?' },
      ],
    }],
    deliverables: [
      { id: createId('deliverable'), title: 'Hero film', aspect: '16:9', durationSeconds: 60, status: 'editing', dueDate: inDays(30) },
      { id: createId('deliverable'), title: 'Social cut-down', aspect: '9:16', durationSeconds: 15, status: 'todo', dueDate: inDays(30) },
    ],
  };
};

export const buildExampleProject = (kind: ExampleKind): Project =>
  kind === 'short' ? buildShortFilm() : buildBrandFilm();
