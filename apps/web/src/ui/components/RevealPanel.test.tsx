import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { RevealView } from '@office-games/shared';
import { RevealPanel } from './RevealPanel';

const reveal: RevealView = {
  questionId: 'q1',
  category: null,
  prompt: 'Pick B',
  answerType: 'choice',
  options: ['A', 'B', 'C'],
  outcome: 'ANSWERED',
  isCorrect: false,
  basePoints: 0,
  bonusPoints: 0,
  points: 0,
  givenAnswer: { type: 'choice', index: 0 },
  correctAnswer: { type: 'choice', index: 1 },
  explanation: 'B is right',
  submittedBy: 'p1',
};

describe('RevealPanel', () => {
  it('marks the wrong answer and reveals the correct one', () => {
    render(<RevealPanel reveal={reveal} ownAnswer />);

    expect(screen.getByText('Nesprávne')).toBeInTheDocument();
    expect(screen.getByText('Správna odpoveď')).toBeInTheDocument();
    expect(screen.getByText('Vaša odpoveď')).toBeInTheDocument();
    expect(screen.getByText('B is right')).toBeInTheDocument();
    expect(screen.getByText('Odpoveď si odoslal ty.')).toBeInTheDocument();
  });

  it('shows points and a speed bonus breakdown for a correct answer', () => {
    render(
      <RevealPanel
        reveal={{
          ...reveal,
          isCorrect: true,
          basePoints: 100,
          bonusPoints: 28,
          points: 128,
          givenAnswer: { type: 'choice', index: 1 },
        }}
        ownAnswer={false}
      />,
    );

    expect(screen.getByText('Správne!')).toBeInTheDocument();
    expect(screen.getByText('+128 b')).toBeInTheDocument();
    expect(screen.getByText('100 základ + 28 za rýchlosť')).toBeInTheDocument();
    expect(screen.getByText('Odpoveď odoslal spoluhráč.')).toBeInTheDocument();
  });

  it('explains an expired question', () => {
    render(
      <RevealPanel
        reveal={{ ...reveal, outcome: 'EXPIRED', givenAnswer: null, submittedBy: null }}
        ownAnswer={false}
      />,
    );

    expect(screen.getByText('Čas vypršal')).toBeInTheDocument();
    expect(screen.getByText('Tím neodpovedal.')).toBeInTheDocument();
  });

  it('shows the right order next to the team own attempt', () => {
    render(
      <RevealPanel
        reveal={{
          ...reveal,
          answerType: 'order',
          options: ['Mačka', 'Mravec', 'Slon'],
          givenAnswer: { type: 'order', order: [0, 1, 2] },
          correctAnswer: { type: 'order', order: [1, 0, 2] },
        }}
        ownAnswer
      />,
    );

    expect(screen.getByText('Správne poradie')).toBeInTheDocument();
    expect(screen.getByText('Vaše poradie')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(
      expect.arrayContaining(['Mravec', 'Mačka', 'Slon']),
    );
  });

  it('lists the right pairs and hides the attempt when it was right', () => {
    render(
      <RevealPanel
        reveal={{
          ...reveal,
          isCorrect: true,
          answerType: 'pairs',
          pairs: { left: ['Slovensko', 'Rakúsko'], right: ['Viedeň', 'Bratislava'] },
          givenAnswer: { type: 'pairs', matches: [1, 0] },
          correctAnswer: { type: 'pairs', matches: [1, 0] },
        }}
        ownAnswer
      />,
    );

    expect(screen.getByText('Slovensko — Bratislava')).toBeInTheDocument();
    expect(screen.getByText('Rakúsko — Viedeň')).toBeInTheDocument();
    expect(screen.queryByText('Vaše páry')).not.toBeInTheDocument();
  });

  it('marks the buggy line and the line the team picked', () => {
    render(
      <RevealPanel
        reveal={{
          ...reveal,
          answerType: 'line',
          lines: ['let a = 1;', 'a =+ 2;', 'print(a);'],
          givenAnswer: { type: 'line', index: 0 },
          correctAnswer: { type: 'line', index: 1 },
        }}
        ownAnswer
      />,
    );

    expect(screen.getByText('Riadok s chybou')).toBeInTheDocument();
    expect(screen.getByText('Váš výber')).toBeInTheDocument();
  });

  it('shows every hint of a riddle after the answer', () => {
    render(
      <RevealPanel reveal={{ ...reveal, hints: ['Prvá nápoveda', 'Druhá nápoveda'] }} ownAnswer />,
    );

    expect(screen.getByText('Prvá nápoveda')).toBeInTheDocument();
    expect(screen.getByText('Druhá nápoveda')).toBeInTheDocument();
  });

  it('keeps the code snippet visible on reveal for code-quiz questions', () => {
    const { container } = render(
      <RevealPanel
        reveal={{ ...reveal, prompt: 'Čo vypíše tento kód?\n```js\nconsole.log(1 + "2");\n```' }}
        ownAnswer
      />,
    );

    expect(container.querySelector('pre code')?.textContent).toBe('console.log(1 + "2");');
  });
});
