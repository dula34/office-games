import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { HistoryItemView, SessionReportView } from '@office-games/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hostApi } from '../../api/hostApi';
import { useHostStore } from '../../host/hostStore';
import { HistoryPage } from './HistoryPage';

vi.mock('../../api/hostApi', () => ({
  hostApi: {
    history: vi.fn(),
    historyReport: vi.fn(),
    questionInsights: vi.fn(),
    setProtected: vi.fn(),
    deleteGame: vi.fn(),
  },
}));

const item: HistoryItemView = {
  sessionId: 's1',
  pin: '123456',
  status: 'FINISHED',
  createdAtMs: Date.UTC(2026, 11, 1, 10, 0),
  lastActivityMs: Date.UTC(2026, 11, 1, 11, 0),
  durationMs: 35 * 60_000,
  playedMs: 30 * 60_000,
  teamCount: 2,
  playerCount: 5,
  winner: { teamName: 'Líšky', teamAvatar: 'fox', score: 640 },
  answered: 20,
  accuracyPct: 70,
  protected: false,
};

const report: SessionReportView = {
  summary: item,
  teams: [
    {
      teamId: 't1',
      name: 'Líšky',
      avatar: 'fox',
      rank: 1,
      score: 640,
      bonusPoints: 15,
      answered: 12,
      correct: 9,
      wrong: 3,
      expired: 0,
      accuracyPct: 75,
      bestStreak: 5,
      members: 3,
      games: [],
    },
  ],
  players: [
    {
      playerId: 'p1',
      name: 'Marek',
      teamName: 'Líšky',
      teamAvatar: 'fox',
      submitted: 6,
      correct: 5,
      wrong: 1,
      accuracyPct: 83,
      points: 520,
      speedBonus: 40,
      bestStreak: 4,
    },
  ],
  games: [{ gameId: 'quiz', gameTitle: 'Kvíz', attempts: 12, correctPct: 70, points: 900 }],
  questions: [
    {
      questionId: 'q1',
      gameId: 'quiz',
      gameTitle: 'Kvíz',
      prompt: 'Najťažšia otázka?',
      category: null,
      answerType: 'choice',
      media: null,
      options: ['Praha', 'Viedeň'],
      correctAnswer: 'Viedeň',
      attempts: 4,
      correct: 0,
      wrong: 4,
      expired: 0,
      correctPct: 0,
    },
  ],
  bonus: [],
  highlights: [
    {
      kind: 'LEAD_CHANGES',
      teamName: null,
      teamAvatar: null,
      playerName: null,
      detail: null,
      value: 3,
    },
  ],
};

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/host" element={<p>host home</p>} />
        <Route path="/host/history" element={<HistoryPage />} />
        <Route path="/host/history/:sessionId" element={<HistoryPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('HistoryPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useHostStore.setState({ token: 'tok', sessionId: null });
    vi.mocked(hostApi.history).mockResolvedValue({ items: [item] });
    vi.mocked(hostApi.questionInsights).mockResolvedValue({
      sessions: 1,
      attempts: 20,
      questions: [{ ...report.questions[0]!, attempts: 5 }],
    });
    vi.mocked(hostApi.historyReport).mockResolvedValue(report);
  });

  it('sends a signed-out host to the login', () => {
    useHostStore.setState({ token: null });
    renderAt('/host/history');

    expect(screen.getByText('host home')).toBeInTheDocument();
  });

  it('lists the stored games with their winner', async () => {
    renderAt('/host/history');

    expect(await screen.findByText(/Líšky · 640 b/)).toBeInTheDocument();
    expect(screen.getByText(/PIN 123456/)).toBeInTheDocument();
  });

  it('shows the hardest questions over all games on the questions tab', async () => {
    renderAt('/host/history');

    fireEvent.click(await screen.findByRole('tab', { name: 'Otázky' }));

    expect(await screen.findByText('Najťažšie otázky')).toBeInTheDocument();
    expect(screen.getAllByText('Najťažšia otázka?').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Viedeň').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/5 pokusov/).length).toBeGreaterThan(0);
  });

  it('shows the report of a game with its highlights', async () => {
    renderAt('/host/history/s1');

    expect((await screen.findAllByText('Vedenie sa zmenilo 3×')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Marek').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Exportovať PDF' })).toBeInTheDocument();
  });

  it('protects a game from the cleanup', async () => {
    vi.mocked(hostApi.setProtected).mockResolvedValue(null);
    renderAt('/host/history/s1');

    fireEvent.click(await screen.findByRole('button', { name: 'Chrániť pred vymazaním' }));

    await waitFor(() => expect(hostApi.setProtected).toHaveBeenCalledWith('tok', 's1', true));
  });

  it('asks before deleting and returns to the list afterwards', async () => {
    vi.mocked(hostApi.deleteGame).mockResolvedValue(null);
    renderAt('/host/history/s1');

    fireEvent.click(await screen.findByRole('button', { name: 'Vymazať' }));
    expect(hostApi.deleteGame).not.toHaveBeenCalled();
    const dialog = screen.getByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Vymazať hru' }));

    await waitFor(() => expect(hostApi.deleteGame).toHaveBeenCalledWith('tok', 's1'));
    expect(await screen.findByText(/Dokončené hry sa po čase mažú/)).toBeInTheDocument();
  });
});
