import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameReviewView } from '@office-games/shared';
import { playerApi } from '../../api/playerApi';
import { usePlayerStore } from '../../player/playerStore';
import { ReviewPage } from './ReviewPage';

vi.mock('../../api/playerApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/playerApi')>();
  return { ...original, playerApi: { review: vi.fn() } };
});

const review: GameReviewView = {
  gameId: 'emoji',
  title: 'Emoji kvíz',
  total: 2,
  points: 120,
  items: [
    {
      index: 0,
      questionId: 'q1',
      category: null,
      prompt: 'Aký film je 🦁👑?',
      answerType: 'choice',
      options: ['Leví kráľ', 'Shrek'],
      outcome: 'ANSWERED',
      isCorrect: true,
      basePoints: 100,
      bonusPoints: 20,
      points: 120,
      givenAnswer: { type: 'choice', index: 0 },
      correctAnswer: { type: 'choice', index: 0 },
      explanation: '',
      submittedBy: 'p2',
      submittedByName: 'Jana',
    },
  ],
};

describe('ReviewPage', () => {
  beforeEach(() => {
    usePlayerStore.setState({
      identity: { sessionId: 's1', pin: '123456', playerId: 'p1', name: 'Marek', teamId: 't1' },
    });
    vi.mocked(playerApi.review).mockResolvedValue({ ...review, serverTimeMs: 0 });
  });

  it('lists each question with the teammate who answered it', async () => {
    render(
      <MemoryRouter initialEntries={['/play/emoji/review']}>
        <Routes>
          <Route path="/play/:gameId/review" element={<ReviewPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Emoji kvíz')).toBeInTheDocument();
    expect(screen.getByText('1/2 otázok · 120 b')).toBeInTheDocument();
    expect(screen.getByText('Odpovedal: Jana')).toBeInTheDocument();
    expect(screen.getByText(/Aký film/)).toBeInTheDocument();
  });
});
