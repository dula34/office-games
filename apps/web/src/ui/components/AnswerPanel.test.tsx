import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PublicQuestionView } from '@office-games/shared';
import { AnswerPanel } from './AnswerPanel';

const base = {
  id: 'q1',
  index: 0,
  category: null,
  prompt: 'P',
  timeLimitSec: 30,
  opened: true,
  remainingMs: 20_000,
};

describe('AnswerPanel', () => {
  it('submits the chosen option only after confirmation', () => {
    const onSubmit = vi.fn();
    const question: PublicQuestionView = {
      ...base,
      answerType: 'choice',
      options: ['Vue.js', 'React'],
    };
    render(<AnswerPanel question={question} disabled={false} onSubmit={onSubmit} />);

    const submit = screen.getByRole('button', { name: 'Odoslať odpoveď' });
    expect(submit).toBeDisabled();

    fireEvent.click(screen.getByRole('radio', { name: /React/ }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(submit);

    expect(onSubmit).toHaveBeenCalledWith({ type: 'choice', index: 1 });
  });

  it('supports true or false questions', () => {
    const onSubmit = vi.fn();
    render(
      <AnswerPanel
        question={{ ...base, answerType: 'boolean' }}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.click(screen.getByRole('radio', { name: 'Nepravda' }));
    fireEvent.click(screen.getByRole('button', { name: 'Odoslať odpoveď' }));

    expect(onSubmit).toHaveBeenCalledWith({ type: 'boolean', value: false });
  });

  it('supports numeric estimates', () => {
    const onSubmit = vi.fn();
    render(
      <AnswerPanel
        question={{ ...base, answerType: 'number' }}
        disabled={false}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(screen.getByLabelText('Tvoj odhad'), { target: { value: '206' } });
    fireEvent.click(screen.getByRole('button', { name: 'Odoslať odpoveď' }));

    expect(onSubmit).toHaveBeenCalledWith({ type: 'number', value: 206 });
  });

  it('blocks input while disabled', () => {
    const question: PublicQuestionView = { ...base, answerType: 'choice', options: ['A', 'B'] };
    render(<AnswerPanel question={question} disabled onSubmit={vi.fn()} />);

    expect(screen.getByRole('radio', { name: /A/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Odoslať odpoveď' })).toBeDisabled();
  });
});
