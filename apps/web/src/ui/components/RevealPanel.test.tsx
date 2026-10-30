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
});
