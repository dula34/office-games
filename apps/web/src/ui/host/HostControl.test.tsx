import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HostSessionView } from '@office-games/shared';
import { hostApi } from '../../api/hostApi';
import { useHostStore } from '../../host/hostStore';
import { HostPage } from '../pages/HostPage';

vi.mock('../../api/hostApi', () => ({
  hostApi: { view: vi.fn(), setJoinQrVisible: vi.fn(), games: vi.fn(), action: vi.fn() },
}));
vi.mock('../../realtime/useRealtime', () => ({ useRealtime: () => 'open' }));

const view: HostSessionView & { serverTimeMs: number } = {
  sessionId: 's1',
  pin: '123456',
  joinUrl: 'http://localhost/?pin=123456',
  joinQrVisible: false,
  maxTeamSize: null,
  teamSelection: 'PLAYERS',
  unassignedCount: 0,
  status: 'RUNNING',
  durationMs: null,
  remainingMs: null,
  elapsedMs: 60_000,
  gameCount: 8,
  answeredTotal: 0,
  leaderboardHidden: false,
  teams: [],
  leaderboard: [],
  highlights: [],
  awards: [],
  finale: null,
  questionPlan: [],
  players: [],
  teamProgress: [],
  serverTimeMs: 0,
};

describe('HostControl join QR switch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useHostStore.setState({ token: 'tok', sessionId: 's1' });
    vi.mocked(hostApi.setJoinQrVisible).mockResolvedValue({} as never);
  });

  it('switches the QR code on for the big screen while the game runs', async () => {
    vi.mocked(hostApi.view).mockResolvedValue(view);
    render(
      <MemoryRouter>
        <HostPage />
      </MemoryRouter>,
    );

    fireEvent.click(
      await screen.findByRole('button', { name: 'Zobraziť QR kód na veľkej obrazovke' }),
    );

    await waitFor(() => expect(hostApi.setJoinQrVisible).toHaveBeenCalledWith('tok', 's1', true));
  });

  it('offers to hide it again when it is on, and not at all after the game finished', async () => {
    vi.mocked(hostApi.view).mockResolvedValue({ ...view, joinQrVisible: true });
    const { unmount } = render(
      <MemoryRouter>
        <HostPage />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('button', { name: 'Skryť QR kód na veľkej obrazovke' }),
    ).toBeInTheDocument();
    unmount();

    vi.mocked(hostApi.view).mockResolvedValue({ ...view, status: 'FINISHED', joinQrVisible: true });
    render(
      <MemoryRouter>
        <HostPage />
      </MemoryRouter>,
    );
    await screen.findByText('Skončila');
    expect(
      screen.queryByRole('button', { name: /QR kód na veľkej obrazovke/ }),
    ).not.toBeInTheDocument();
  });

  it('asks before ending the game and ends it only after confirming', async () => {
    vi.mocked(hostApi.view).mockResolvedValue(view);
    vi.mocked(hostApi.action).mockResolvedValue({} as never);
    render(
      <MemoryRouter>
        <HostPage />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Ukončiť hru' }));
    expect(hostApi.action).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Zrušiť' }),
    );
    expect(hostApi.action).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Ukončiť hru' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ukončiť hru' }),
    );
    await waitFor(() => expect(hostApi.action).toHaveBeenCalledWith('tok', 's1', 'end'));
  });

  it('asks before logging out', async () => {
    vi.mocked(hostApi.view).mockResolvedValue(view);
    render(
      <MemoryRouter>
        <HostPage />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Odhlásiť' }));
    expect(useHostStore.getState().token).toBe('tok');
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Odhlásiť' }),
    );

    expect(useHostStore.getState().token).toBeNull();
  });
});
