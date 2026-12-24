/**
 * Interview planning and on-set logging.
 *
 * `Interview.questions` is one flat, ordered list. A section is the run of
 * questions sharing a `section` name (kept contiguous here), and a follow-up
 * belongs to the nearest question above it that is not one.
 */
import { createId } from '../ids';
import type { ScheduleBlock } from '../scheduling';
import type { Interview, InterviewQuestion, OnCameraPerson } from './types';

export const sectionOf = (question: Pick<InterviewQuestion, 'section'>): string => question.section?.trim() ?? '';

/** A question and the follow-ups under it; they move together. */
type Family = InterviewQuestion[];

export interface QuestionSection {
  name: string;
  families: Family[];
}

/** Sections in the order they first appear. */
export const groupQuestions = (questions: readonly InterviewQuestion[]): QuestionSection[] => {
  const sections = new Map<string, Family[]>();
  for (const question of questions) {
    const name = sectionOf(question);
    const families = sections.get(name) ?? [];
    sections.set(name, families);
    if (question.followUp && families.length) families[families.length - 1].push(question);
    else families.push([question]);
  }
  return [...sections].map(([name, families]) => ({ name, families }));
};

const flatten = (sections: QuestionSection[]): InterviewQuestion[] => sections.flatMap((section) => section.families.flat());

/** Sections contiguous, and no follow-up without a question above it. */
export const normalizeQuestions = (questions: readonly InterviewQuestion[]): InterviewQuestion[] =>
  groupQuestions(questions).flatMap((section) =>
    section.families.flatMap(([head, ...rest]) => [head.followUp ? { ...head, followUp: undefined } : head, ...rest]));

/** "1", "2", "2a", "2b" — follow-ups are lettered under their question. */
export const numberQuestions = (questions: readonly InterviewQuestion[]): Map<string, string> => {
  const labels = new Map<string, string>();
  let number = 0;
  for (const section of groupQuestions(questions)) {
    for (const family of section.families) {
      number += 1;
      family.forEach((question, index) => {
        labels.set(question.id, index === 0 ? `${number}` : `${number}${String.fromCharCode(96 + ((index - 1) % 26) + 1)}`);
      });
    }
  }
  return labels;
};

/** Where a new question goes: after `afterId`, otherwise at the end of `section`. */
export interface InsertPoint {
  afterId?: string;
  section?: string;
  followUp?: boolean;
}

export const insertQuestions = (
  questions: readonly InterviewQuestion[],
  added: readonly InterviewQuestion[],
  at: InsertPoint,
): InterviewQuestion[] => {
  const list = [...questions];
  let index = at.afterId ? list.findIndex((question) => question.id === at.afterId) : -1;
  if (index >= 0) {
    index += 1;
    // A new question goes past the follow-ups of the one before it.
    if (!added[0]?.followUp) while (list[index]?.followUp && sectionOf(list[index]) === sectionOf(list[index - 1])) index += 1;
  } else {
    const last = list.map(sectionOf).lastIndexOf(at.section ?? '');
    index = last < 0 ? list.length : last + 1;
  }
  list.splice(index, 0, ...added);
  return normalizeQuestions(list);
};

export const newQuestion = (text: string, at: Pick<InsertPoint, 'section' | 'followUp'> = {}): InterviewQuestion => ({
  id: createId('question'),
  text: text.trim(),
  ...(at.section ? { section: at.section } : {}),
  ...(at.followUp ? { followUp: true } : {}),
});

/** Remove one question; its follow-ups become questions of their own. */
export const removeQuestion = (questions: readonly InterviewQuestion[], id: string): InterviewQuestion[] => {
  const index = questions.findIndex((question) => question.id === id);
  if (index < 0) return [...questions];
  const removed = questions[index];
  let promoting = !removed.followUp;
  return normalizeQuestions(questions.flatMap((question, position) => {
    if (position === index) return [];
    if (position > index && promoting) {
      if (question.followUp && sectionOf(question) === sectionOf(removed)) return [{ ...question, followUp: undefined }];
      promoting = false;
    }
    return [question];
  }));
};

/**
 * One step up or down. A question takes its follow-ups with it and crosses into
 * the neighbouring section at an edge; a follow-up stays within its section.
 */
export const moveQuestion = (questions: readonly InterviewQuestion[], id: string, direction: -1 | 1): InterviewQuestion[] => {
  const sections = groupQuestions(questions);
  for (let s = 0; s < sections.length; s += 1) {
    const { families } = sections[s];
    const f = families.findIndex((family) => family.some((question) => question.id === id));
    if (f < 0) continue;
    const family = families[f];
    const position = family.findIndex((question) => question.id === id);
    if (position > 0) {
      const target = position + direction;
      if (target >= 1 && target < family.length) {
        [family[position], family[target]] = [family[target], family[position]];
      } else {
        const neighbour = families[f + direction];
        if (!neighbour) return [...questions];
        const [moved] = family.splice(position, 1);
        neighbour.splice(direction < 0 ? neighbour.length : 1, 0, moved);
      }
    } else if (families[f + direction]) {
      [families[f], families[f + direction]] = [families[f + direction], families[f]];
    } else {
      const next = sections[s + direction];
      if (!next) return [...questions];
      families.splice(f, 1);
      const moved = family.map((question) => ({ ...question, section: next.name || undefined }));
      if (direction < 0) next.families.push(moved);
      else next.families.unshift(moved);
    }
    return flatten(sections);
  }
  return [...questions];
};

/** The first question of a section has nothing to follow. */
export const canBeFollowUp = (questions: readonly InterviewQuestion[], id: string): boolean => {
  const index = questions.findIndex((question) => question.id === id);
  return index > 0 && sectionOf(questions[index - 1]) === sectionOf(questions[index]);
};

export const updateQuestion = (
  questions: readonly InterviewQuestion[],
  id: string,
  patch: Partial<InterviewQuestion>,
): InterviewQuestion[] => questions.map((question) => (question.id === id ? { ...question, ...patch } : question));

export const renameSection = (questions: readonly InterviewQuestion[], from: string, to: string): InterviewQuestion[] =>
  normalizeQuestions(questions.map((question) => (sectionOf(question) === from ? { ...question, section: to.trim() || undefined } : question)));

export interface ParsedQuestion {
  text: string;
  section?: string;
  followUp?: boolean;
}

/**
 * A pasted list. Bullets and numbering are dropped; "# Name" or "Name:" starts a
 * section; an indented or arrowed line is a follow-up.
 */
export const parseQuestionList = (input: string, startSection = ''): ParsedQuestion[] => {
  const parsed: ParsedQuestion[] = [];
  let section = startSection;
  let baseIndent: number | undefined;
  for (const raw of input.replace(/\r\n?/g, '\n').split('\n')) {
    let line = raw.trim();
    if (!line) continue;
    const heading = /^#+\s*(.+)$/.exec(line) ?? /^([^?]{1,60}):$/.exec(line);
    if (heading) {
      section = heading[1].replace(/:$/, '').trim();
      continue;
    }
    const indent = raw.replace(/\t/g, '    ').search(/\S/);
    baseIndent ??= indent;
    const arrowed = /^(↳|->|→|>)\s*/.test(line);
    line = line.replace(/^(↳|->|→|>)\s*/, '').replace(/^([-*•·]|\(?\d{1,3}[.)]|[a-z][.)])\s+/i, '').trim();
    if (!line) continue;
    const followUp = (arrowed || indent >= baseIndent + 2) && parsed.length > 0 && (parsed[parsed.length - 1].section ?? '') === section;
    parsed.push({ text: line, ...(section ? { section } : {}), ...(followUp ? { followUp: true } : {}) });
  }
  return parsed;
};

/** Fresh, unasked copies of questions this interview does not already have. */
export const questionsToAdd = (
  existing: readonly InterviewQuestion[],
  source: ReadonlyArray<ParsedQuestion & { mustAsk?: boolean }>,
): InterviewQuestion[] => {
  const seen = new Set(existing.map((question) => question.text.trim().toLowerCase()));
  return source.flatMap((question) => {
    const key = question.text.trim().toLowerCase();
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [{ ...newQuestion(question.text, question), ...(question.mustAsk ? { mustAsk: true } : {}) }];
  });
};

export interface StarterSet {
  id: string;
  name: string;
  list: string;
}

export const STARTER_SETS: StarterSet[] = [
  {
    id: 'founder',
    name: 'Founder or maker',
    list: `# Origins
Tell me your name and what you do here.
How did this begin?
  What nearly stopped you?
# The work
Walk me through an ordinary day.
What do you notice that a newcomer would miss?
# Looking ahead
Who is it all for?
What do you want to still be true in ten years?`,
  },
  {
    id: 'customer',
    name: 'Customer testimonial',
    list: `# Before
Introduce yourself and what you do.
What was the problem before?
  Can you give me a specific moment?
# Change
What made you try it?
What is different now?
  Is there a number or an example for that?
# Verdict
Who would you recommend it to, and why?`,
  },
  {
    id: 'documentary',
    name: 'Documentary life story',
    list: `# Background
Say and spell your name.
Where did you grow up, and what was it like?
# The turning point
When did you first realise something had changed?
  Where were you, and who was with you?
What did you do next?
# Reflection
What do people get wrong about this?
Is there anything I should have asked you?`,
  },
  {
    id: 'vox',
    name: 'Event vox pop',
    list: `What brought you here today?
What has been the best moment so far?
  Why that one?
Describe today in three words.`,
  },
];

export interface QuestionStats {
  total: number;
  mustAsk: number;
  asked: number;
  stillToAsk: InterviewQuestion[];
}

export const questionStats = (questions: readonly InterviewQuestion[]): QuestionStats => ({
  total: questions.length,
  mustAsk: questions.filter((question) => question.mustAsk).length,
  asked: questions.filter((question) => question.asked).length,
  stillToAsk: questions.filter((question) => question.mustAsk && !question.asked),
});

export interface GoodAnswer {
  interviewId: string;
  questionId: string;
  person: string;
  role: string;
  section: string;
  question: string;
  answer: string;
  timecode: string;
}

export const collectGoodAnswers = (interviews: readonly Interview[]): GoodAnswer[] =>
  interviews.flatMap((interview) => interview.questions.filter((question) => question.goodAnswer).map((question) => ({
    interviewId: interview.id,
    questionId: question.id,
    person: interview.name,
    role: interview.role ?? '',
    section: sectionOf(question),
    question: question.text,
    answer: question.answer ?? '',
    timecode: question.timecode ?? '',
  })));

export const goodAnswersText = (answers: readonly GoodAnswer[]): string =>
  answers.map((entry) => [
    `${entry.person}${entry.role ? ` (${entry.role})` : ''}${entry.timecode ? ` [${entry.timecode}]` : ''}`,
    `Q: ${entry.question}`,
    ...(entry.answer ? [`A: ${entry.answer}`] : []),
  ].join('\n')).join('\n\n');

export const goodAnswersRows = (answers: readonly GoodAnswer[]): string[][] => [
  ['Person', 'Role', 'Section', 'Question', 'Answer', 'Timecode'],
  ...answers.map((entry) => [entry.person, entry.role, entry.section, entry.question, entry.answer, entry.timecode]),
];

/** Time of day as a stamp for matching against camera clocks. */
export const clockStamp = (date: Date): string =>
  [date.getHours(), date.getMinutes(), date.getSeconds()].map((part) => String(part).padStart(2, '0')).join(':');

export const formatElapsed = (milliseconds: number): string => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const rest = [Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
  return hours ? `${hours}:${rest}` : rest;
};

export const interviewSlotLabel = (interview: Pick<Interview, 'name' | 'role'>): string =>
  `Interview: ${interview.name}${interview.role ? ` (${interview.role})` : ''}`;

export const interviewScheduleBlock = (interview: Pick<Interview, 'name' | 'role'>, minutes: number): ScheduleBlock => ({
  id: createId('block'),
  kind: 'manual',
  manualType: 'other',
  label: interviewSlotLabel(interview),
  estimatedMinutes: Math.max(1, Math.round(minutes) || 45),
});

export interface PersonSource {
  key: string;
  name: string;
  role?: string;
  onCameraId?: string;
  personId?: string;
}

/** People already in the project who have no interview yet. */
export const interviewCandidates = (
  interviews: readonly Interview[],
  onCamera: readonly OnCameraPerson[],
  people: ReadonlyArray<{ id: string; displayName: string; role?: string }>,
): PersonSource[] => {
  const interviewed = new Set(interviews.map((interview) => interview.onCameraId));
  const names = new Set(interviews.map((interview) => interview.name.trim().toLowerCase()));
  const listed = new Set(onCamera.flatMap((entry) => [entry.personId, entry.name.trim().toLowerCase()]));
  return [
    ...onCamera
      .filter((entry) => !interviewed.has(entry.id) && !names.has(entry.name.trim().toLowerCase()))
      .map((entry) => {
        // A linked entry reads its name and role from the contact.
        const person = people.find((item) => item.id === entry.personId);
        return { key: entry.id, name: person?.displayName ?? entry.name, role: person?.role ?? entry.role, onCameraId: entry.id };
      }),
    ...people
      .filter((person) => !listed.has(person.id) && !listed.has(person.displayName.trim().toLowerCase()) && !names.has(person.displayName.trim().toLowerCase()))
      .map((person) => ({ key: person.id, name: person.displayName, role: person.role, personId: person.id })),
  ];
};

/**
 * A new interview. Someone not yet on the on-camera list is added to it, with
 * the release still missing, so their consent is not forgotten.
 */
export const createInterview = (
  source: Omit<PersonSource, 'key'>,
  onCamera: readonly OnCameraPerson[],
): { interview: Interview; onCamera?: OnCameraPerson[] } => {
  const name = source.name.trim();
  const existing = onCamera.find((entry) => entry.id === source.onCameraId || entry.name.trim().toLowerCase() === name.toLowerCase());
  const person: OnCameraPerson = existing ?? {
    id: createId('oncamera'),
    name,
    release: 'missing',
    ...(source.role ? { role: source.role } : {}),
    ...(source.personId ? { personId: source.personId } : {}),
  };
  const role = source.role ?? person.role;
  return {
    interview: { id: createId('interview'), name, onCameraId: person.id, questions: [], ...(role ? { role } : {}) },
    ...(existing ? {} : { onCamera: [...onCamera, person] }),
  };
};
