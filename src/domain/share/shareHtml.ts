/**
 * The view-only share file: one self-contained HTML page for a client, the cast
 * or the crew. Pure: images arrive as data URLs.
 *
 * Privacy is by construction — each audience lists what it includes, and
 * nothing here reads rates, budget, diets, medical notes or anyone's phone or
 * email. The one exception is the production contact. Free text is also
 * scrubbed, because people type numbers into notes.
 */
import type { CameraElement, Project, SceneSetup } from '../../types';
import { orderedStoryboardShots } from '../../utils/storyboardOrder';
import { START_SLOT, visibleStoryboardSlots } from '../../utils/storyboardFrames';
import { approvalLine, beatOutline, briefFields, DELIVERABLE_STATUS_LABELS, formatRunningTime } from '../printing/clientDocuments';
import { isWritingText } from '../productionWriting/document';
import { deriveOneLiner, type OneLinerDay } from '../reports/oneLiner';
import { buildCallSheetProjectContext, callSheetForDay } from '../reports/callSheetForDay';
import { resolveDayLocations } from '../reports/dayLocations';
import { sceneIdsScheduledOn } from '../reports/dayCast';
import { cachedScriptBreakdown } from '../script/breakdownCache';
import { shotScriptExcerpt } from '../script/shotExcerpt';

export type ShareAudience = 'client' | 'cast' | 'crew';

export interface ShareHtmlInput {
  project: Project;
  audience: ShareAudience;
  /** Required for the cast file: whose it is. */
  personId?: string;
  /** Image reference (asset id or data URL) -> data URL. */
  images?: Readonly<Record<string, string>>;
  generatedOn: string;
}

export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/g;
const PHONE = /(?:\+|\(|\b)\d[\d ()./-]{5,}\d/g;

/** Remove email addresses and anything that reads as a phone number. */
export const scrubContacts = (value: string): string => value
  .replace(EMAIL, '[removed]')
  .replace(PHONE, (match) => {
    const digits = match.replace(/\D/g, '').length;
    if (/^\d{4}-\d{2}-\d{2}$/.test(match) || /^\d{1,2}\.\d{1,2}\.\d{4}$/.test(match)) return match;
    return digits >= 9 || (digits >= 7 && /^(\+|\(|0)/.test(match)) ? '[removed]' : match;
  });

/** http(s) only for typed links; anything else is shown as text. */
export const safeHref = (value: string): string | null => {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
};

const text = (value: string | undefined): string => escapeHtml(scrubContacts(value ?? ''));
const paragraphs = (value: string | undefined): string => (value?.trim() ? `<p class="pre">${text(value)}</p>` : '');
const section = (title: string, body: string): string => (body ? `<section><h2>${title}</h2>${body}</section>` : '');
const list = (items: string[]): string => (items.length ? `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>` : '');
const table = (headers: string[], rows: string[][]): string => (rows.length
  ? `<div class="scroll"><table><thead><tr>${headers.map((header) => `<th>${header}</th>`).join('')}</tr></thead><tbody>${rows
    .map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
  : '');

const image = (input: ShareHtmlInput, ref: string | undefined, alt: string): string => {
  const src = ref ? input.images?.[ref] : undefined;
  return src && /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(src)
    ? `<img src="${src}" alt="${text(alt)}">` : '';
};

const boardFrames = (setup: SceneSetup) => orderedStoryboardShots(setup).flatMap((shot) => {
  const camera = setup.elements.find((element): element is CameraElement => element.type === 'camera' && element.id === shot.cameraId);
  return visibleStoryboardSlots(shot, camera, true).filter((slot) => !!slot.frame?.image).map((slot) => ({
    ref: slot.frame!.image,
    caption: [shot.shotNumber, slot.key === START_SLOT ? '' : slot.label, shot.name].filter(Boolean).join(' · '),
  }));
});

/** Every image the file for this audience shows. */
export function shareImageRefs(project: Project, audience: ShareAudience): string[] {
  const frames = audience === 'cast' ? [] : (project.setups ?? []).flatMap((setup) => boardFrames(setup).map((frame) => frame.ref));
  return [...new Set([project.coverImageId, ...frames].filter((ref): ref is string => !!ref))];
}

/** People a cast file can be made for. */
export function shareCastPeople(project: Project): Array<{ id: string; name: string }> {
  const cast = new Set((project.castAssignments ?? []).map((assignment) => assignment.personId));
  return (project.people ?? [])
    .filter((person) => cast.has(person.id) || person.kind === 'cast' || person.kind === 'talent')
    .map((person) => ({ id: person.id, name: person.displayName }));
}

const scenesOf = (project: Project) => project.scriptScenes?.length
  ? project.scriptScenes
  : cachedScriptBreakdown(project.scriptLines ?? [], project.characters, project.locations, project.screenplayLayout).scenes;

const oneLiner = (project: Project): OneLinerDay[] => deriveOneLiner({
  days: project.productionDays ?? [], blocks: project.scheduleBlocks ?? [], scenes: scenesOf(project),
  setups: project.setups, castAssignments: project.castAssignments,
});

const storyboard = (input: ShareHtmlInput): string => section('Storyboard', (input.project.setups ?? []).map((setup) => {
  const figures = boardFrames(setup).map((frame) => {
    const picture = image(input, frame.ref, frame.caption);
    return picture ? `<figure>${picture}<figcaption>${text(frame.caption)}</figcaption></figure>` : '';
  }).join('');
  return figures ? `<h3>Scene ${text(setup.sceneNumber)} — ${text(setup.name)}</h3><div class="grid">${figures}</div>` : '';
}).join(''));

function clientBody(input: ShareHtmlInput): string {
  const { project } = input;
  const colors = (project.brief?.brandColors ?? []).filter((color) => /^#[0-9a-f]{6}$/i.test(color));
  const fields = briefFields(project).map(([label, value]) => `<dt>${label}</dt><dd class="pre">${text(value)}</dd>`).join('');
  const brief = (fields ? `<dl>${fields}</dl>` : '')
    + (colors.length ? `<p>${colors.map((color) => `<span class="swatch" style="background:${color}"></span>${color} `).join('')}</p>` : '')
    + paragraphs(approvalLine(project));

  const outline = beatOutline(project, { clientSafe: true });
  const writing = (['synopsis', 'treatment'] as const).map((kind) => {
    const blocks = (project.productionDocuments?.[kind] ?? []).filter(isWritingText)
      .map((block) => block.runs.map((run) => run.text).join('')).filter((line) => line.trim());
    return blocks.length ? `<h3>${kind === 'synopsis' ? 'Synopsis' : 'Treatment'}</h3>${blocks.map(paragraphs).join('')}` : '';
  }).join('');
  const story = outline.acts.filter((act) => act.beats.length)
    .map((act) => `<h3>${text(act.title)}</h3>${list(act.beats.map((beat) => text(beat.title)))}`).join('');
  const links = list((project.referenceLinks ?? []).map((link) => {
    const href = safeHref(link.url);
    const label = text(link.title || link.url);
    return (href ? `<a href="${escapeHtml(href)}" rel="noopener noreferrer">${label}</a>` : label)
      + (link.note ? ` — ${text(link.note)}` : '');
  }));
  const deliverables = table(['Title', 'Format', 'Length', 'Version', 'Status', 'Due'], (project.deliverables ?? []).map((item) => [
    text(item.title), text(item.aspect), formatRunningTime(item.durationSeconds), text(item.version),
    DELIVERABLE_STATUS_LABELS[item.status], text(item.dueDate),
  ]));

  return section('Brief', brief)
    + section('Concept', paragraphs(outline.logline) + writing + story + (links ? `<h3>References</h3>${links}` : ''))
    + storyboard(input)
    + section('Deliverables', deliverables);
}

function castBody(input: ShareHtmlInput): string {
  const { project, personId } = input;
  const person = project.people?.find((candidate) => candidate.id === personId);
  if (!person) throw new Error('Choose whose schedule to share.');
  const characterIds = new Set((project.castAssignments ?? []).filter((item) => item.personId === person.id).map((item) => item.characterId));
  const characters = cachedScriptBreakdown(project.scriptLines ?? [], project.characters, project.locations, project.screenplayLayout)
    .characters.filter((character) => characterIds.has(character.id));
  const scenes = scenesOf(project).filter((scene) => !scene.omitted && scene.characterIds.some((id) => characterIds.has(id)));
  const sceneIds = new Set(scenes.map((scene) => scene.id));
  const context = buildCallSheetProjectContext(project);
  const schedule = new Map(oneLiner(project).map((day) => [day.dayId, day]));

  const days = (project.productionDays ?? []).map((day) => {
    const mine = (schedule.get(day.id)?.entries ?? [])
      .flatMap((entry) => (entry.kind === 'scene' && sceneIds.has(entry.sceneId) ? [entry] : []));
    const sheet = callSheetForDay(project, day, context);
    // Only this person's row is ever read from the sheet.
    const row = sheet.cast.find((candidate) => candidate.id === person.id);
    if (!mine.length && !row?.callTime && !row?.pickupTime) return '';
    // Where THEY are needed, not every set of the day.
    const myBlocks = (project.scheduleBlocks ?? []).filter((block) => day.scheduleBlockIds.includes(block.id)
      && [...sceneIdsScheduledOn([block.id], project.scheduleBlocks ?? [], { scriptScenes: scenes, setups: project.setups })]
        .some((id) => sceneIds.has(id)));
    const locations = resolveDayLocations(myBlocks.map((block) => block.id), myBlocks,
      { locations: project.locations, scriptScenes: scenes, setups: project.setups });
    const facts: Array<[string, string | undefined]> = [
      ['Your call', row?.callTime ?? day.crewCall], ['For', row?.callNote],
      ['Pick-up', [row?.pickupTime, row?.pickupLocation].filter(Boolean).join(' · ')],
      ['Location', locations.map((location) => [location.name, location.address].filter(Boolean).join(', ')).join(' / ')],
      ['Parking', sheet.parking], ['Unit base', sheet.unitBase],
    ];
    return `<h3>${text([day.name, day.date].filter(Boolean).join(' · '))}</h3><dl>${facts
      .filter(([, value]) => !!value)
      .map(([label, value]) => `<dt>${label}</dt><dd>${text(value)}</dd>`).join('')}</dl>${list(
      mine.map((entry) => `Scene ${text(entry.sceneNumber)} — ${text([entry.intExt, entry.set, entry.timeOfDay].filter(Boolean).join(' '))}`))}`;
  }).join('');

  return `<p class="lead">For ${text(person.displayName)}${characters.length ? ` as ${text(characters.map((c) => c.canonicalName).join(', '))}` : ''}</p>`
    + section('Your call times', days || '<p>No shooting days scheduled for you yet.</p>')
    + section('Your scenes', table(['Scene', 'Heading', 'Synopsis'], scenes.map((scene) => [
      text(scene.sceneNumber), text(scene.heading), text(scene.synopsis),
    ])));
}

function crewBody(input: ShareHtmlInput): string {
  const { project } = input;
  const context = buildCallSheetProjectContext(project);
  const schedule = oneLiner(project).map((day) => `<h3>${text([day.dayName, day.date].filter(Boolean).join(' · '))}</h3>${list(
    day.entries.map((entry) => (entry.kind === 'banner' ? `<em>${text(entry.label)}</em>`
      : `Scene ${text(entry.sceneNumber)} — ${text([entry.intExt, entry.set, entry.timeOfDay].filter(Boolean).join(' '))}`)))}`).join('');
  const sheets = table(['Day', 'Date', 'Call', 'Wrap', 'Locations', 'Parking', 'Unit base', 'Weather'],
    (project.productionDays ?? []).map((day) => {
      const sheet = callSheetForDay(project, day, context);
      return [
        text(day.name), text(day.date), text(sheet.crewCall), text(sheet.plannedWrap),
        sheet.locations.map((location) => text([location.name, location.address].filter(Boolean).join(', '))).join('<br>'),
        text(sheet.parking), text(sheet.unitBase), text(sheet.weatherSummary),
      ];
    }));
  const marks = (project.setups ?? []).flatMap((setup) => setup.scriptMarks ?? []);
  const shots = table(['Scene', 'Shot', 'Name', 'Size', 'Lens', 'Movement', 'Framing', 'Script'],
    (project.setups ?? []).flatMap((setup) => setup.shots.map((shot) => [
      text(shot.sceneNumber || setup.sceneNumber), text(shot.shotNumber), text(shot.name), text(shot.shotSize),
      shot.lensMm ? `${Number(shot.lensMm)}mm` : '', text(shot.movement), text(shot.framingDescription),
      text(shotScriptExcerpt(shot, marks, project.scriptLines ?? [])),
    ])));
  return section('Schedule', schedule) + section('Call sheets', sheets) + section('Shot list', shots) + storyboard(input);
}

const STYLE = `body{font:15px/1.5 system-ui,sans-serif;color:#17202a;max-width:60rem;margin:0 auto;padding:1.5rem}
h1{margin:0}h2{border-bottom:2px solid #17202a;margin-top:2.5rem}img{max-width:100%;height:auto;display:block}
.pre{white-space:pre-wrap}.lead{font-size:1.15rem}dt{font-weight:700;font-size:.8rem;text-transform:uppercase;color:#5b6673}dd{margin:0 0 .6rem}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.85rem}th,td{border:1px solid #c9d0d8;padding:.3rem .5rem;text-align:left;vertical-align:top}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr));gap:1rem}figure{margin:0}figcaption{font-size:.8rem;color:#5b6673}
.swatch{display:inline-block;width:1.2rem;height:1.2rem;vertical-align:middle;margin-right:.3rem;border:1px solid #c9d0d8}
footer{margin-top:3rem;border-top:1px solid #c9d0d8;padding-top:1rem;font-size:.85rem;color:#5b6673}
@media print{h3,figure,tr{break-inside:avoid}}`;

const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";

export function buildShareHtml(input: ShareHtmlInput): string {
  const { project, audience } = input;
  const title = text(project.title.trim() || 'Untitled production');
  const body = audience === 'client' ? clientBody(input) : audience === 'cast' ? castBody(input) : crewBody(input);
  // The production contact is the one set of contact details that is meant to travel.
  const info = project.productionCompanyInfo;
  const email = info?.email?.trim();
  const contact = [
    project.productionCompany && escapeHtml(project.productionCompany),
    info?.phone && escapeHtml(info.phone),
    email && (/^[^\s@?&#]+@[^\s@?&#]+$/.test(email)
      ? `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>` : escapeHtml(email)),
  ].filter(Boolean).join(' · ');
  const label = { client: 'Production plan', cast: 'Cast schedule', crew: 'Crew plan' }[audience];
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
<title>${title} — ${label}</title><style>${STYLE}</style></head><body>
<header><h1>${title}</h1><p>${label} · view only · ${escapeHtml(input.generatedOn)}</p>${image(input, project.coverImageId, 'Cover')}</header>
${body}
<footer>${contact ? `Production contact: ${contact}` : ''}</footer>
</body></html>
`;
}
