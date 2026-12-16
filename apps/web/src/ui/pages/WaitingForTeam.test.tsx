import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerStateView } from '@office-games/shared';
import { playerApi } from '../../api/playerApi';
import { usePlayerStore } from '../../player/playerStore';
import { TeamDashboardPage } from './TeamDashboardPage';

vi.mock('../../api/playerApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/playerApi')>();
  return {
    ...original,
    playerApi: {
      me: vi.fn(),
      chooseTeam: vi.fn(),
      createTeam: vi.fn(),
      leave: vi.fn(),
      dashboard: vi.fn(),
    },
  };
});
vi.mock('../../realtime/useRealtime', () => ({ useRealtime: () => 'open' }));

const waiting: PlayerStateView = {
  player: { id: 'p1', name: 'Marek', teamId: null },
  status: 'LOBBY',
  maxTeamSize: 2,
  teamSelection: 'PLAYERS',
  teams: [
    { id: 't1', name: 'Foxes', avatar: 'fox', memberCount: 1, members: ['Anna'] },
    { id: 't2', name: 'Wolves', avatar: 'wolf', memberCount: 2, members: ['Ben', 'Eva'] },
  ],
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/play']}>
      <Routes>
        <Route path="/play" element={<TeamDashboardPage />} />
        <Route path="/" element={<p>join</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('player without a team', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    usePlayerStore.setState({
      identity: { sessionId: 's1', pin: '123456', playerId: 'p1', name: 'Marek', teamId: null },
    });
    vi.mocked(playerApi.me).mockResolvedValue({ ...waiting, serverTimeMs: 0 });
    vi.mocked(playerApi.chooseTeam).mockResolvedValue({} as never);
    vi.mocked(playerApi.createTeam).mockResolvedValue({} as never);
    vi.mocked(playerApi.leave).mockResolvedValue({} as never);
  });

  it('offers the lobby teams, with full ones disabled', async () => {
    renderPage();

    expect(await screen.findByText('Ahoj Marek!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Foxes/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Wolves/ })).toBeDisabled();
  });

  it('joins a team or creates a new one on request', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /Foxes/ }));
    await waitFor(() => expect(playerApi.chooseTeam).toHaveBeenCalledWith('s1', 'p1', 't1'));

    expect(screen.getByRole('button', { name: 'Vytvoriť tím' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Názov tímu'), {
      target: { value: ' Orly ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Vytvoriť tím' }));
    await waitFor(() =>
      expect(playerApi.createTeam).toHaveBeenCalledWith('s1', 'p1', 'Orly', 'bear'),
    );
  });

  it('only explains the situation in automatic mode', async () => {
    vi.mocked(playerApi.me).mockResolvedValue({
      ...waiting,
      teamSelection: 'AUTO',
      serverTimeMs: 0,
    });
    renderPage();

    expect(
      await screen.findByText('Tímy rozdelíme automaticky, keď host spustí hru.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Vytvoriť tím' })).not.toBeInTheDocument();
  });

  it('moves on to the dashboard once the server placed the player in a team', async () => {
    vi.mocked(playerApi.me).mockResolvedValue({
      ...waiting,
      status: 'RUNNING',
      player: { id: 'p1', name: 'Marek', teamId: 't1' },
      serverTimeMs: 0,
    });
    vi.mocked(playerApi.dashboard).mockReturnValue(new Promise(() => undefined));
    renderPage();

    await waitFor(() => expect(usePlayerStore.getState().identity?.teamId).toBe('t1'));
  });

  it('lets the player leave', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Odísť z hry' }));
    expect(playerApi.leave).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Odísť z hry' }),
    );

    await waitFor(() => expect(screen.getByText('join')).toBeInTheDocument());
    expect(playerApi.leave).toHaveBeenCalledWith('s1', 'p1');
  });
});
