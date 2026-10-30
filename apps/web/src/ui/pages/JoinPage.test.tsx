import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { playerApi } from '../../api/playerApi';
import { usePlayerStore } from '../../player/playerStore';
import { JoinPage } from './JoinPage';

vi.mock('../../api/playerApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/playerApi')>();
  return { ...original, playerApi: { lobby: vi.fn(), join: vi.fn() } };
});

const lobby = {
  sessionId: 's1',
  pin: '123456',
  status: 'LOBBY' as const,
  durationMs: 3_600_000,
  remainingMs: 3_600_000,
  joinUrl: 'http://localhost/?pin=123456',
  gameCount: 8,
  answeredTotal: 0,
  leaderboardHidden: false,
  activity: [],
  teams: [
    { id: 't1', name: 'Foxes', memberCount: 1 },
    { id: 't2', name: 'Wolves', memberCount: 0 },
  ],
  leaderboard: [],
  serverTimeMs: 0,
};

function renderJoin(initial = '/') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <Routes>
        <Route path="/" element={<JoinPage />} />
        <Route path="/play" element={<p>dashboard</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('JoinPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    usePlayerStore.setState({ identity: null });
    vi.mocked(playerApi.lobby).mockResolvedValue(lobby);
    vi.mocked(playerApi.join).mockResolvedValue({
      player: { id: 'p1', name: 'Marek', teamId: 't1' },
      session: { id: 's1', pin: '123456', status: 'LOBBY', durationMs: 1, teams: [], players: [] },
    });
  });

  it('lists the teams once a full PIN is entered and joins the chosen team', async () => {
    renderJoin();
    expect(screen.queryByText('Foxes')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText('Tvoja prezývka'), { target: { value: ' Marek ' } });
    fireEvent.click(await screen.findByRole('radio', { name: /Foxes/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Pripojiť sa' }));

    await waitFor(() => expect(screen.getByText('dashboard')).toBeInTheDocument());
    expect(playerApi.join).toHaveBeenCalledWith({ pin: '123456', name: 'Marek', teamId: 't1' });
    expect(usePlayerStore.getState().identity).toMatchObject({ playerId: 'p1', teamId: 't1' });
  });

  it('prefills the PIN from the QR link', async () => {
    renderJoin('/?pin=123456');

    expect(screen.getByLabelText('PIN')).toHaveValue('123456');
    expect(await screen.findByText('Wolves')).toBeInTheDocument();
  });

  it('asks for a team before joining', async () => {
    renderJoin('/?pin=123456');
    fireEvent.change(screen.getByLabelText('Tvoja prezývka'), { target: { value: 'Marek' } });
    await screen.findByText('Foxes');

    fireEvent.click(screen.getByRole('button', { name: 'Pripojiť sa' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Vyber si tím.');
    expect(playerApi.join).not.toHaveBeenCalled();
  });

  it('skips the form for a returning player', () => {
    usePlayerStore.setState({
      identity: { sessionId: 's1', pin: '123456', playerId: 'p1', name: 'Marek', teamId: 't1' },
    });
    renderJoin();

    expect(screen.getByText('dashboard')).toBeInTheDocument();
  });
});
