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

  describe('ordering', () => {
    const question: PublicQuestionView = {
      ...base,
      answerType: 'order',
      options: ['Mačka', 'Mravec', 'Slon'],
    };

    it('can be submitted as shown, in the display order', () => {
      const onSubmit = vi.fn();
      render(<AnswerPanel question={question} disabled={false} onSubmit={onSubmit} />);

      fireEvent.click(screen.getByRole('button', { name: 'Odoslať odpoveď' }));

      expect(onSubmit).toHaveBeenCalledWith({ type: 'order', order: [0, 1, 2] });
    });

    it('moves an item up and down', () => {
      const onSubmit = vi.fn();
      render(<AnswerPanel question={question} disabled={false} onSubmit={onSubmit} />);

      fireEvent.click(screen.getByRole('button', { name: 'Posunúť „Mravec“ vyššie' }));
      fireEvent.click(screen.getByRole('button', { name: 'Posunúť „Mačka“ nižšie' }));
      fireEvent.click(screen.getByRole('button', { name: 'Odoslať odpoveď' }));

      // Mravec first, then Slon, then Mačka.
      expect(onSubmit).toHaveBeenCalledWith({ type: 'order', order: [1, 2, 0] });
    });

    it('cannot move the first item up or the last item down', () => {
      render(<AnswerPanel question={question} disabled={false} onSubmit={vi.fn()} />);

      expect(screen.getByRole('button', { name: 'Posunúť „Mačka“ vyššie' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Posunúť „Slon“ nižšie' })).toBeDisabled();
    });
  });

  describe('matching', () => {
    const question: PublicQuestionView = {
      ...base,
      answerType: 'pairs',
      pairs: { left: ['Slovensko', 'Rakúsko'], right: ['Viedeň', 'Bratislava'] },
    };
    const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

    it('needs every item paired before it can be submitted', () => {
      const onSubmit = vi.fn();
      render(<AnswerPanel question={question} disabled={false} onSubmit={onSubmit} />);
      const submit = screen.getByRole('button', { name: 'Odoslať odpoveď' });
      expect(submit).toBeDisabled();

      tap('1 Slovensko');
      tap('Bratislava');
      expect(submit).toBeDisabled();
      tap('2 Rakúsko');
      tap('Viedeň');
      fireEvent.click(submit);

      expect(onSubmit).toHaveBeenCalledWith({ type: 'pairs', matches: [1, 0] });
    });

    it('lets the team undo a pair by tapping it and pick another partner', () => {
      const onSubmit = vi.fn();
      render(<AnswerPanel question={question} disabled={false} onSubmit={onSubmit} />);

      tap('1 Slovensko');
      tap('Viedeň');
      // Tapping the left item again frees Viedeň and waits for a new partner.
      tap('1 Slovensko');
      tap('Bratislava');
      tap('2 Rakúsko');
      tap('Viedeň');
      fireEvent.click(screen.getByRole('button', { name: 'Odoslať odpoveď' }));

      expect(onSubmit).toHaveBeenCalledWith({ type: 'pairs', matches: [1, 0] });
    });

    it('moves a partner to the newly chosen item instead of using it twice', () => {
      render(<AnswerPanel question={question} disabled={false} onSubmit={vi.fn()} />);

      tap('1 Slovensko');
      tap('Viedeň');
      tap('2 Rakúsko');
      tap('1 Viedeň');

      // Slovensko lost its partner, so the answer is incomplete again.
      expect(screen.getByRole('button', { name: 'Odoslať odpoveď' })).toBeDisabled();
    });
  });

  describe('find the line', () => {
    const question: PublicQuestionView = {
      ...base,
      answerType: 'line',
      lines: ['let a = 1;', 'a =+ 2;', 'print(a);'],
      language: 'ts',
    };

    it('names the language of the listing', () => {
      render(<AnswerPanel question={question} disabled={false} onSubmit={vi.fn()} />);

      expect(screen.getByText('TypeScript')).toBeInTheDocument();
    });

    it('submits the tapped line', () => {
      const onSubmit = vi.fn();
      render(<AnswerPanel question={question} disabled={false} onSubmit={onSubmit} />);
      const submit = screen.getByRole('button', { name: 'Odoslať odpoveď' });
      expect(submit).toBeDisabled();

      fireEvent.click(screen.getByRole('radio', { name: /Riadok 2/ }));
      fireEvent.click(submit);

      expect(onSubmit).toHaveBeenCalledWith({ type: 'line', index: 1 });
    });
  });
});
