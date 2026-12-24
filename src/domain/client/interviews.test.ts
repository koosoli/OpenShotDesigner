import { describe, expect, it } from 'vitest';
import { addScheduleBlockCommand } from '../commands/schedule';
import { buildCallSheetProjectContext, callSheetForDay } from '../reports/callSheetForDay';
import type { Project } from '../../types';
import {
  collectGoodAnswers, createInterview, formatElapsed, goodAnswersText, insertQuestions, interviewCandidates,
  interviewScheduleBlock, moveQuestion, newQuestion, numberQuestions, parseQuestionList, questionStats,
  questionsToAdd, removeQuestion, STARTER_SETS,
} from './interviews';
import type { InterviewQuestion } from './types';

const q = (id: string, extra: Partial<InterviewQuestion> = {}): InterviewQuestion => ({ id, text: id, ...extra });
const ids = (list: InterviewQuestion[]) => list.map((item) => item.id);
const list = [q('a', { section: 'One' }), q('a1', { section: 'One', followUp: true }), q('b', { section: 'One' }), q('c', { section: 'Two' })];

describe('interview questions', () => {
  it('numbers follow-ups under their question', () => {
    expect([...numberQuestions(list).values()]).toEqual(['1', '1a', '2', '3']);
  });

  it('inserts after a question and its follow-ups, or at the end of a section', () => {
    expect(ids(insertQuestions(list, [q('n', { section: 'One' })], { afterId: 'a' }))).toEqual(['a', 'a1', 'n', 'b', 'c']);
    expect(ids(insertQuestions(list, [q('n', { section: 'One', followUp: true })], { afterId: 'a' }))).toEqual(['a', 'n', 'a1', 'b', 'c']);
    expect(ids(insertQuestions(list, [q('n', { section: 'One' })], { section: 'One' }))).toEqual(['a', 'a1', 'b', 'n', 'c']);
  });

  it('moves a question with its follow-ups and across sections', () => {
    expect(ids(moveQuestion(list, 'a', 1))).toEqual(['b', 'a', 'a1', 'c']);
    const crossed = moveQuestion(list, 'b', 1);
    expect(crossed.find((item) => item.id === 'b')?.section).toBe('Two');
    expect(ids(crossed)).toEqual(['a', 'a1', 'b', 'c']);
    expect(ids(moveQuestion(list, 'a1', 1))).toEqual(['a', 'b', 'a1', 'c']);
    expect(ids(moveQuestion(list, 'a', -1))).toEqual(ids(list));
  });

  it('promotes follow-ups when their question is removed', () => {
    const next = removeQuestion(list, 'a');
    expect(ids(next)).toEqual(['a1', 'b', 'c']);
    expect(next[0].followUp).toBeUndefined();
  });

  it('parses a pasted list with headings, numbering and follow-ups', () => {
    expect(parseQuestionList('## Start\n1. First?\n   - Deeper?\nThe end:\n• Last?\n↳ And?')).toEqual([
      { text: 'First?', section: 'Start' },
      { text: 'Deeper?', section: 'Start', followUp: true },
      { text: 'Last?', section: 'The end' },
      { text: 'And?', section: 'The end', followUp: true },
    ]);
  });

  it('copies without on-set marks or duplicates', () => {
    const added = questionsToAdd([q('x', { text: 'Why?' })], [
      q('y', { text: 'why?' }), q('z', { text: 'How?', mustAsk: true, asked: true, answer: 'so' }),
    ]);
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ text: 'How?', mustAsk: true });
    expect(added[0].asked).toBeUndefined();
    expect(added[0].answer).toBeUndefined();
    expect(STARTER_SETS.every((set) => parseQuestionList(set.list).length > 2)).toBe(true);
  });

  it('counts what is still to ask and collects good answers', () => {
    const questions = [q('a', { mustAsk: true }), q('b', { mustAsk: true, asked: true, goodAnswer: true, answer: 'Yes', timecode: '10:00:00' })];
    expect(ids(questionStats(questions).stillToAsk)).toEqual(['a']);
    const answers = collectGoodAnswers([{ id: 'i', name: 'Sam', role: 'Chef', questions }]);
    expect(goodAnswersText(answers)).toBe('Sam (Chef) [10:00:00]\nQ: b\nA: Yes');
    expect(formatElapsed(3_725_000)).toBe('1:02:05');
    expect(newQuestion('  Hi  ').text).toBe('Hi');
  });
});

describe('people', () => {
  it('lists people without an interview and records new ones as on camera', () => {
    const { interview, onCamera } = createInterview({ name: 'Sam', personId: 'p1' }, []);
    expect(onCamera).toMatchObject([{ name: 'Sam', release: 'missing', personId: 'p1' }]);
    expect(createInterview({ name: 'sam' }, onCamera!).onCamera).toBeUndefined();
    expect(interviewCandidates([interview], onCamera!, [{ id: 'p1', displayName: 'Sam' }, { id: 'p2', displayName: 'Kim' }])
      .map((entry) => entry.name)).toEqual(['Kim']);
  });
});

describe('interview slot', () => {
  it('appears on the day’s call sheet', () => {
    const project = {
      id: 'p', title: 'T', setups: [], productionDays: [{ id: 'd', name: 'Day 1', crewCall: '09:00', scheduleBlockIds: [] }],
    } as unknown as Project;
    const block = interviewScheduleBlock({ name: 'Sam', role: 'Chef' }, 30);
    const next = addScheduleBlockCommand(project, { block, dayId: 'd' }).project;
    const sheet = callSheetForDay(next, next.productionDays![0], buildCallSheetProjectContext(next));
    expect(sheet.schedule).toMatchObject([{ label: 'Interview: Sam (Chef)', estimatedMinutes: 30, scheduledStart: '09:00' }]);
  });
});
