// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent } from '@testing-library/react';
import { renderPanel } from '../__tests__/renderPanel';

afterEach(cleanup);

describe('InterviewsPanel', () => {
  it('adds a person, writes questions with Enter and logs an answer on set', async () => {
    const view = await renderPanel({ module: 'interviews/InterviewsPanel', exportName: 'InterviewsPanel' });
    const questions = () => view.project().interviews![0].questions;

    fireEvent.change(view.getByLabelText('Name of a new person'), { target: { value: 'Sam' } });
    fireEvent.click(view.getByRole('button', { name: 'Add' }));
    expect(view.project().onCamera?.at(-1)).toMatchObject({ name: 'Sam', release: 'missing' });

    fireEvent.click(view.getByRole('button', { name: 'Add question' }));
    for (const text of ['First?', 'Second?']) {
      const input = view.getByLabelText('New question');
      fireEvent.change(input, { target: { value: text } });
      fireEvent.keyDown(input, { key: 'Enter' });
    }
    fireEvent.keyDown(view.getByLabelText('New question'), { key: 'Escape' });
    expect(questions().map((q) => q.text)).toEqual(['First?', 'Second?']);

    // Enter on an existing question, then a follow-up.
    fireEvent.keyDown(view.getByLabelText('Text of question 1'), { key: 'Enter', shiftKey: true });
    const followUp = view.getByLabelText('New follow-up question');
    fireEvent.change(followUp, { target: { value: 'Why?' } });
    fireEvent.blur(followUp);
    expect(questions().map((q) => [q.text, Boolean(q.followUp)])).toEqual([['First?', false], ['Why?', true], ['Second?', false]]);

    fireEvent.click(view.getByRole('button', { name: 'Must ask question 2' }));
    fireEvent.click(view.getByRole('switch', { name: 'On set' }));
    expect(view.getByText('Still to ask (1)')).toBeTruthy();
    fireEvent.click(view.getByRole('button', { name: 'Good answer to question 2' }));
    expect(view.getByText('All must-ask questions asked')).toBeTruthy();
    expect(questions()[2]).toMatchObject({ asked: true, goodAnswer: true });
  });
});
