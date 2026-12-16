import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { playerApi } from '../../api/playerApi';
import { usePlayerStore } from '../../player/playerStore';
import { TeamDashboardPage } from './TeamDashboardPage';

vi.mock('../../api/playerApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/playerApi')>();
  return { ...original, playerApi: { dashboard: vi.fn(), leave: vi.fn() } };
});
vi.mock('../../realtime/useRealtime', () => ({ useRealtime: () => 'open' }));

const dashboard = {
  teamId: 't1',
  teamName: 'Foxes',
  teamAvatar: 'fox',
  members: [
    { id: 'p1', name: 'Marek' },
    { id: 'p2', name: 'Jana' },
  ],
  stats: {
    answered: 5,
    correct: 3,
    wrong: 2,
    expired: 1,
    totalQuestions: 12,
    progressPct: 50,
    members: [
      { id: 'p1', name: 'Marek', answered: 3, correct: 2, wrong: 1, points: 240 },
      { id: 'p2', name: 'Jana', answered: 2, correct: 1, wrong: 1, points: 110 },
    ],
  },
  score: 120,
  rank: 2,
  sessionStatus: 'RUNNING' as const,
  durationMs: 3_600_000,
  remainingMs: 1_800_000,
  elapsedMs: 1_800_000,
  games: [],
  bonus: { status: 'DISABLED' as const, attemptsMax: 10, attemptsUsed: 0, bestScore: 0, points: 0 },
  serverTimeMs: 0,
};

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/play']}>
      <Routes>
        <Route path="/play" element={<TeamDashboardPage />} />
        <Route path="/" element={<p>join</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function openTeamMenu() {
  fireEvent.click(await screen.findByRole('button', { name: /Menu tímu/ }));
}

describe('TeamDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    usePlayerStore.setState({
      identity: { sessionId: 's1', pin: '123456', playerId: 'p1', name: 'Marek', teamId: 't1' },
    });
    vi.mocked(playerApi.dashboard).mockResolvedValue(dashboard);
    vi.mocked(playerApi.leave).mockResolvedValue({} as never);
  });

  it('shows who is in the team and marks the current player', async () => {
    renderDashboard();

    expect(await screen.findByText('Marek (ty)')).toBeInTheDocument();
    expect(screen.getByText('Jana')).toBeInTheDocument();
  });

  it('keeps the theme and leave options behind the team picture', async () => {
    renderDashboard();

    await screen.findByText('Marek (ty)');
    expect(screen.queryByRole('button', { name: 'Odísť z hry' })).not.toBeInTheDocument();
    await openTeamMenu();
    expect(screen.getByRole('button', { name: 'Odísť z hry' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Odísť z hry' })).not.toBeInTheDocument();
  });

  it('tells the server when the player leaves, then returns to the join screen', async () => {
    renderDashboard();

    await openTeamMenu();
    fireEvent.click(await screen.findByRole('button', { name: 'Odísť z hry' }));
    expect(playerApi.leave).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Odísť z hry' }),
    );

    await waitFor(() => expect(screen.getByText('join')).toBeInTheDocument());
    expect(playerApi.leave).toHaveBeenCalledWith('s1', 'p1');
    expect(usePlayerStore.getState().identity).toBeNull();
  });

  it('stays in the game when the player cancels leaving', async () => {
    renderDashboard();

    await openTeamMenu();
    fireEvent.click(await screen.findByRole('button', { name: 'Odísť z hry' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Zrušiť' }),
    );

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(playerApi.leave).not.toHaveBeenCalled();
    expect(usePlayerStore.getState().identity).not.toBeNull();
  });

  it('shows the team statistics with what each teammate contributed', async () => {
    renderDashboard();

    expect(await screen.findByText('Štatistika tímu')).toBeInTheDocument();
    expect(screen.getByText('50 %')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Marek \(ty\) 2 1 240/ })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Jana 1 1 110/ })).toBeInTheDocument();
  });

  it('shows elapsed time instead of a countdown when the game has no time limit', async () => {
    vi.mocked(playerApi.dashboard).mockResolvedValue({
      ...dashboard,
      sessionStatus: 'PAUSED',
      durationMs: null,
      remainingMs: null,
      elapsedMs: 125_000,
    });
    renderDashboard();

    expect(await screen.findByText('Uplynulo')).toBeInTheDocument();
    expect(screen.getByText('2:05')).toBeInTheDocument();
    expect(screen.queryByLabelText('Zostávajúci čas session')).not.toBeInTheDocument();
  });

  it('offers the bonus game only when it is unlocked', async () => {
    const bonus = { attemptsMax: 10, attemptsUsed: 2, bestScore: 4, points: 20 };
    vi.mocked(playerApi.dashboard).mockResolvedValue({
      ...dashboard,
      sessionStatus: 'RUNNING',
      bonus: { ...bonus, status: 'LOCKED' },
    });
    const { unmount } = renderDashboard();
    expect(await screen.findByText(/Odomkne sa po dokončení všetkých hier/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Bonusová hra/ })).not.toBeInTheDocument();
    unmount();

    vi.mocked(playerApi.dashboard).mockResolvedValue({
      ...dashboard,
      sessionStatus: 'RUNNING',
      bonus: { ...bonus, status: 'AVAILABLE' },
    });
    renderDashboard();
    expect(await screen.findByRole('link', { name: /Bonusová hra/ })).toHaveAttribute(
      'href',
      '/play/bonus',
    );
  });
});
