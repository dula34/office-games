import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionDto, SessionOverviewView } from '@office-games/shared';
import { playerApi } from '../../api/playerApi';
import { usePlayerStore } from '../../player/playerStore';
import { JoinPage } from './JoinPage';

vi.mock('../../api/playerApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/playerApi')>();
  return { ...original, playerApi: { lobby: vi.fn(), join: vi.fn() } };
});

const lobby: SessionOverviewView = {
  sessionId: 's1',
  pin: '123456',
  joinUrl: 'http://localhost/?pin=123456',
  joinQrVisible: false,
  maxTeamSize: 2,
  teamSelection: 'PLAYERS',
  unassignedCount: 0,
  status: 'LOBBY',
  durationMs: 3_600_000,
  remainingMs: 3_600_000,
  elapsedMs: 0,
  gameCount: 8,
  answeredTotal: 0,
  leaderboardHidden: false,
  teams: [
    { id: 't1', name: 'Foxes', avatar: 'fox', memberCount: 1, members: ['Anna'] },
    { id: 't2', name: 'Wolves', avatar: 'wolf', memberCount: 2, members: ['Ben', 'Eva'] },
  ],
  leaderboard: [],
  highlights: [],
  awards: [],
  finale: null,
};

const session: SessionDto = {
  id: 's1',
  pin: '123456',
  status: 'LOBBY',
  durationMs: 1,
  maxTeamSize: 2,
  teamSelection: 'PLAYERS',
  teams: [],
  players: [],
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

function fillBasics() {
  fireEvent.change(screen.getByLabelText('Tvoja prezývka'), { target: { value: ' Marek ' } });
}

describe('JoinPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    usePlayerStore.setState({ identity: null });
    vi.mocked(playerApi.lobby).mockResolvedValue({ ...lobby, serverTimeMs: 0 });
    vi.mocked(playerApi.join).mockResolvedValue({
      player: { id: 'p1', name: 'Marek', teamId: 't1' },
      playerToken: 'tok-p1',
      session,
    });
  });

  it('lists the teams with their fill level once a full PIN is entered and joins the chosen one', async () => {
    renderJoin();
    fireEvent.change(screen.getByLabelText('PIN'), { target: { value: '123456' } });
    fillBasics();

    fireEvent.click(await screen.findByRole('radio', { name: /Foxes/ }));
    expect(screen.getByText('1/2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pripojiť sa' }));

    await waitFor(() => expect(screen.getByText('dashboard')).toBeInTheDocument());
    expect(playerApi.join).toHaveBeenCalledWith({ pin: '123456', name: 'Marek', teamId: 't1' });
    expect(usePlayerStore.getState().identity).toMatchObject({
      playerId: 'p1',
      teamId: 't1',
      token: 'tok-p1',
    });
  });

  it('disables full teams', async () => {
    renderJoin('/?pin=123456');

    expect(await screen.findByRole('radio', { name: /Wolves/ })).toBeDisabled();
  });

  it('creates a new team with the name the player chose', async () => {
    renderJoin('/?pin=123456');
    fillBasics();

    fireEvent.click(await screen.findByRole('radio', { name: 'Nový tím' }));
    fireEvent.change(screen.getByLabelText('Názov tímu'), {
      target: { value: 'Orly ' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Sova' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pripojiť sa' }));

    await waitFor(() => expect(playerApi.join).toHaveBeenCalled());
    expect(playerApi.join).toHaveBeenCalledWith({
      pin: '123456',
      name: 'Marek',
      createTeam: { name: 'Orly', avatar: 'owl' },
    });
  });

  it('asks for a team name instead of inventing one', async () => {
    renderJoin('/?pin=123456');
    fillBasics();

    fireEvent.click(await screen.findByRole('radio', { name: 'Nový tím' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pripojiť sa' }));

    expect(await screen.findByText('Pomenuj svoj tím.')).toBeInTheDocument();
    expect(playerApi.join).not.toHaveBeenCalled();
  });

  it('shows who is in each team and blocks avatars that are already worn', async () => {
    renderJoin('/?pin=123456');
    fillBasics();

    expect(await screen.findByText('Ben, Eva')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Nový tím' }));
    expect(screen.getByRole('radio', { name: 'Líška' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Medveď' })).toBeChecked();
  });

  it('joins without a team by default, to be placed automatically at the start', async () => {
    vi.mocked(playerApi.join).mockResolvedValue({
      player: { id: 'p1', name: 'Marek', teamId: null },
      playerToken: 'tok-p1',
      session,
    });
    renderJoin('/?pin=123456');
    fillBasics();
    await screen.findByText('Foxes');

    fireEvent.click(screen.getByRole('button', { name: 'Pripojiť sa' }));

    await waitFor(() =>
      expect(playerApi.join).toHaveBeenCalledWith({ pin: '123456', name: 'Marek' }),
    );
    expect(usePlayerStore.getState().identity?.teamId).toBeNull();
  });

  it('hides the team choice when teams are formed automatically', async () => {
    vi.mocked(playerApi.lobby).mockResolvedValue({
      ...lobby,
      teamSelection: 'AUTO',
      serverTimeMs: 0,
    });
    renderJoin('/?pin=123456');

    expect(
      await screen.findByText('Tímy rozdelíme automaticky pri štarte hry.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Foxes')).not.toBeInTheDocument();
  });

  it('asks for a nickname', async () => {
    renderJoin('/?pin=123456');
    await screen.findByText('Foxes');

    fireEvent.click(screen.getByRole('button', { name: 'Pripojiť sa' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Zadaj prezývku.');
    expect(playerApi.join).not.toHaveBeenCalled();
  });

  it('skips the form for a returning player', () => {
    usePlayerStore.setState({
      identity: { sessionId: 's1', pin: '123456', playerId: 'p1', name: 'Marek', teamId: 't1' },
    });
    renderJoin();

    expect(screen.getByText('dashboard')).toBeInTheDocument();
  });

  it('shows the join form when the scanned PIN belongs to another game than the stored one', async () => {
    usePlayerStore.setState({
      identity: { sessionId: 's1', pin: '123456', playerId: 'p1', name: 'Marek', teamId: 't1' },
    });
    renderJoin('/?pin=654321');

    expect(screen.queryByText('dashboard')).not.toBeInTheDocument();
    expect(await screen.findByLabelText(/pin/i)).toHaveValue('654321');
  });

  it('keeps resuming when the scanned PIN is the stored game', () => {
    usePlayerStore.setState({
      identity: { sessionId: 's1', pin: '123456', playerId: 'p1', name: 'Marek', teamId: 't1' },
    });
    renderJoin('/?pin=123456');

    expect(screen.getByText('dashboard')).toBeInTheDocument();
  });
});
