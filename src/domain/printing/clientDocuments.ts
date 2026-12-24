/**
 * The facts behind the story and client documents (overview, brief, beats,
 * bible, delivery). The PDFs and the view-only share file both read these, so
 * they cannot disagree.
 *
 * `clientSafe` is for copies that leave the production: no planning notes,
 * open threads or release records.
 */
import type { Project } from '../../types';
import type { DeliverableStatus, ReleaseStatus } from '../client/types';
import { cachedScriptBreakdown } from '../script/breakdownCache';
import { actOfBeat, canvasList, onCanvas, openThreads } from '../story/logic';
import type { StoryBeat } from '../story/types';
import { WRITING_PRINT_SECTIONS } from '../productionWriting/document';
import type { BuiltInPrintSection, ProductionFolder } from './productionFolder';

export const DELIVERABLE_STATUS_LABELS: Record<DeliverableStatus, string> = {
  todo: 'To do', editing: 'Editing', review: 'In review', approved: 'Approved', delivered: 'Delivered',
};

export const RELEASE_STATUS_LABELS: Record<ReleaseStatus, string> = {
  missing: 'Missing', requested: 'Requested', signed: 'Signed', notice: 'Notice given', not_needed: 'Not needed',
};

export const formatRunningTime = (seconds: number | undefined): string =>
  seconds === undefined ? '' : `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

/** Labelled brief fields that have something in them. Never a phone number. */
export function briefFields(project: Project): Array<[string, string]> {
  const brief = project.brief ?? {};
  const contact = brief.contactName
    || project.people?.find((person) => person.id === brief.contactPersonId)?.displayName;
  const fields: Array<[string, string | undefined]> = [
    ['Client', brief.client], ['Client contact', contact], ['Goal', brief.goal], ['Audience', brief.audience],
    ['Key message', brief.keyMessage], ['Concept', brief.concept], ['Delivery date', brief.deliveryDate],
  ];
  return fields.filter((field): field is [string, string] => !!field[1]?.trim());
}

export function approvalLine(project: Project): string {
  const approval = project.brief?.approval;
  if (!approval) return '';
  return `Concept approved by ${approval.by} on ${approval.date}${approval.note ? ` — ${approval.note}` : ''}`;
}

const charactersOf = (project: Project) =>
  cachedScriptBreakdown(project.scriptLines ?? [], project.characters, project.locations, project.screenplayLayout).characters;

const scenesOf = (project: Project) => project.scriptScenes?.length
  ? project.scriptScenes
  : cachedScriptBreakdown(project.scriptLines ?? [], project.characters, project.locations, project.screenplayLayout).scenes;

export interface BeatEntry {
  title: string;
  notes?: string;
  scenes: string[];
  characters: string[];
  leadsTo: string[];
}

export interface BeatOutline {
  logline: string;
  acts: Array<{ title: string; beats: BeatEntry[] }>;
  openThreads: string[];
}

/**
 * Beats by act, canvas by canvas and acts left to right, including those in
 * collapsed acts; scene and character ids resolved to names.
 */
export function beatOutline(project: Project, { clientSafe = false } = {}): BeatOutline {
  const board = project.storyBoard ?? { acts: [], beats: [], links: [] };
  const names = new Map(charactersOf(project).map((character) => [character.id, character.canonicalName]));
  const scenes = new Map(scenesOf(project).map((scene) => [scene.id, scene.sceneNumber]));
  const titles = new Map(board.beats.map((beat) => [beat.id, beat.title || 'Untitled beat']));
  const entry = (beat: StoryBeat): BeatEntry => ({
    title: beat.title || 'Untitled beat',
    ...(!clientSafe && beat.notes?.trim() ? { notes: beat.notes } : {}),
    scenes: (beat.sceneIds ?? []).flatMap((id) => scenes.get(id) ?? []),
    characters: (beat.characterIds ?? []).flatMap((id) => names.get(id) ?? []),
    leadsTo: board.links.filter((link) => link.from === beat.id).flatMap((link) => titles.get(link.to) ?? []),
  });
  const canvases = canvasList(board);
  const acts = canvases.flatMap((canvas) => {
    const here = onCanvas(board, canvas.id);
    const named = (title: string) => (canvases.length > 1 ? `${canvas.title}: ${title}` : title);
    const ordered = [...here.beats].sort((a, b) => a.x - b.x || a.y - b.y);
    const groups = [...here.acts].sort((a, b) => a.x - b.x).map((act) => ({
      title: named(act.title),
      beats: ordered.filter((beat) => actOfBeat(here, beat)?.id === act.id).map(entry),
    }));
    const loose = ordered.filter((beat) => !actOfBeat(here, beat)).map(entry);
    if (loose.length) groups.push({ title: named(here.acts.length ? 'Outside the acts' : 'Beats'), beats: loose });
    return groups;
  });
  return {
    logline: board.logline?.trim() ?? '',
    acts,
    openThreads: clientSafe ? [] : openThreads(board).map((beat) => beat.title || 'Untitled beat'),
  };
}

export interface BibleCharacter {
  name: string;
  fields: Array<[string, string]>;
  imageIds: string[];
}

export function bibleCharacters(project: Project): BibleCharacter[] {
  const profiles = new Map((project.characterProfiles ?? []).map((profile) => [profile.characterId, profile]));
  const people = new Map((project.people ?? []).map((person) => [person.id, person.displayName]));
  return charactersOf(project).map((character) => {
    const profile = profiles.get(character.id);
    const played = (project.castAssignments ?? []).filter((item) => item.characterId === character.id)
      .flatMap((item) => people.get(item.personId) ?? []).join(', ');
    const fields: Array<[string, string | undefined]> = [
      ['Played by', played], ['Character age', profile?.age], ['Description', profile?.description],
      ['Backstory', profile?.backstory], ['Arc', profile?.arc],
    ];
    return {
      name: character.canonicalName,
      fields: fields.filter((field): field is [string, string] => !!field[1]?.trim()),
      imageIds: profile?.imageIds ?? [],
    };
  });
}

export interface OverviewModel {
  logline: string;
  facts: Array<[string, string]>;
  deliverables: string[];
  days: string[];
}

export function overviewModel(project: Project, { clientSafe = false } = {}): OverviewModel {
  const brief = new Map(briefFields(project));
  const shots = (project.setups ?? []).reduce((sum, setup) => sum + setup.shots.length, 0);
  const onCamera = project.onCamera ?? [];
  const cleared = onCamera.filter((person) => person.release === 'signed' || person.release === 'notice' || person.release === 'not_needed');
  const facts: Array<[string, string | undefined]> = [
    ['Client', brief.get('Client')], ['Goal', brief.get('Goal')], ['Audience', brief.get('Audience')],
    ['Key message', brief.get('Key message')], ['Delivery date', brief.get('Delivery date')],
    ['Approval', approvalLine(project)], ['Production company', project.productionCompany],
    ['Director', project.director], ['Cinematographer', project.cinematographer],
    ['Scenes', project.scriptScenes?.length ? String(project.scriptScenes.length) : undefined],
    ['Planned shots', shots ? String(shots) : undefined],
    ['Releases cleared', !clientSafe && onCamera.length ? `${cleared.length} of ${onCamera.length}` : undefined],
  ];
  return {
    logline: project.storyBoard?.logline?.trim() ?? '',
    facts: facts.filter((field): field is [string, string] => !!field[1]?.trim()),
    deliverables: (project.deliverables ?? []).map((item) => [
      item.title, item.aspect, formatRunningTime(item.durationSeconds), DELIVERABLE_STATUS_LABELS[item.status], item.dueDate,
    ].filter(Boolean).join(' · ')),
    days: (project.productionDays ?? []).map((day) => [day.name, day.date, day.crewCall && `call ${day.crewCall}`].filter(Boolean).join(' · ')),
  };
}

const hasStoryboardArt = (project: Project): boolean => (project.setups ?? []).some((setup) => setup.shots.some((shot) =>
  !!shot.storyboardImage || Object.values(shot.storyboardFrames ?? {}).some((frame) => !!frame.image)));

/**
 * The "Client production plan" preset: only sections that have something to
 * show, and none that carry crew contacts or private notes.
 */
export function clientPlanFolder(project: Project): ProductionFolder {
  const writing = (section: 'synopsis' | 'treatment') => !!project.productionDocuments?.[WRITING_PRINT_SECTIONS[section]]?.length;
  const wanted: Array<[BuiltInPrintSection, boolean]> = [
    ['overview', true],
    ['brief', briefFields(project).length > 0],
    ['synopsis', writing('synopsis')],
    ['treatment', writing('treatment')],
    ['storybeats', !!project.storyBoard?.beats.length],
    ['storyboard', hasStoryboardArt(project)],
    ['shotlist', (project.setups ?? []).some((setup) => setup.shots.length > 0)],
    ['shootingschedule', !!project.productionDays?.length],
    ['delivery', !!project.deliverables?.length],
  ];
  return {
    sections: wanted.filter(([, present]) => present).map(([section]) => section),
    presentation: { title: `${project.title.trim() || 'Untitled production'} — Client production plan`, contents: true },
    options: { shotlist: { thumbnails: false, thumbnailSize: 'M', allScenes: true } },
  };
}
