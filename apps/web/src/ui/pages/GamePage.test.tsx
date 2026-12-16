import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { playerApi } from '../../api/playerApi';
import { usePlayerStore } from '../../player/playerStore';
import { GamePage } from './GamePage';

vi.mock('../../api/playerApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/playerApi')>();
  return {
    ...original,
    playerApi: {
      game: vi.fn(),
      dashboard: vi.fn(),
      claimAnswer: vi.fn(),
      releaseAnswer: vi.fn(),
    },
  };
});
vi.mock('../../realtime/useRealtime', () => ({ useRealtime: () => 'open' }));

const question = {
  id: 'q1',
  index: 0,
  category: null,
  prompt: 'Hlavné mesto Slovenska?',
  answerType: 'choice' as const,
  options: ['Bratislava', 'Košice'],
  timeLimitSec: 30,
  opened: true,
  remainingMs: 25_000,
};

const gameState = {
  gameId: 'quiz',
  status: 'IN_PROGRESS' as const,
  answered: 0,
  total: 3,
  points: 0,
  question,
  lastResult: null,
  answering: null,
  serverTimeMs: 0,
};

const dashboard = {
  teamId: 't1',
  teamName: 'Foxes',
  teamAvatar: 'fox',
  members: [],
  stats: {
    answered: 0,
    correct: 0,
    wrong: 0,
    expired: 0,
    totalQuestions: 3,
    progressPct: 0,
    members: [],
  },
  score: 0,
  rank: 1,
  sessionStatus: 'RUNNING' as const,
  durationMs: 3_600_000,
  remainingMs: 3_000_000,
  elapsedMs: 600_000,
  games: [{ gameId: 'quiz', title: 'Kvíz' }],
  bonus: { status: 'DISABLED' as const, attemptsMax: 0, attemptsUsed: 0, bestScore: 0, points: 0 },
  serverTimeMs: 0,
};

function renderGame() {
  return render(
    <MemoryRouter initialEntries={['/play/quiz']}>
      <Routes>
        <Route path="/play/:gameId" element={<GamePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('GamePage answer lock', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    usePlayerStore.setState({
      identity: { sessionId: 's1', pin: '123456', playerId: 'p1', name: 'Marek', teamId: 't1' },
    });
    vi.mocked(playerApi.dashboard).mockResolvedValue(dashboard as never);
    vi.mocked(playerApi.game).mockResolvedValue(gameState as never);
    vi.mocked(playerApi.claimAnswer).mockResolvedValue(gameState as never);
    vi.mocked(playerApi.releaseAnswer).mockResolvedValue(undefined as never);
  });

  it('claims the question on the first touch, only once', async () => {
    renderGame();

    const option = await screen.findByRole('radio', { name: /Bratislava/ });
    fireEvent.pointerDown(option);
    fireEvent.pointerDown(option);

    await waitFor(() =>
      expect(playerApi.claimAnswer).toHaveBeenCalledWith('s1', 't1', 'quiz', 'q1', 'p1'),
    );
    expect(playerApi.claimAnswer).toHaveBeenCalledTimes(1);
  });

  it('waits while a teammate is answering', async () => {
    vi.mocked(playerApi.game).mockResolvedValue({
      ...gameState,
      answering: { playerId: 'p2', playerName: 'Jana' },
    } as never);
    renderGame();

    expect(await screen.findByText('Jana práve odpovedá…')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Bratislava/ })).toBeDisabled();
  });

  it('does not block the player who holds the claim', async () => {
    vi.mocked(playerApi.game).mockResolvedValue({
      ...gameState,
      answering: { playerId: 'p1', playerName: 'Marek' },
    } as never);
    renderGame();

    expect(await screen.findByRole('radio', { name: /Bratislava/ })).toBeEnabled();
    expect(screen.queryByText(/práve odpovedá/)).not.toBeInTheDocument();
  });

  it('tells the player when the claim was taken first by a teammate', async () => {
    vi.mocked(playerApi.claimAnswer).mockRejectedValue(
      new ApiError(409, 'ANSWER_LOCKED', 'Jana is answering this question'),
    );
    renderGame();

    fireEvent.pointerDown(await screen.findByRole('radio', { name: /Bratislava/ }));

    expect(await screen.findByText('Jana práve odpovedá, počkaj chvíľu.')).toBeInTheDocument();
  });
});
