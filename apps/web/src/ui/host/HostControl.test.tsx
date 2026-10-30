import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HostSessionView } from '@office-games/shared';
import { hostApi } from '../../api/hostApi';
import { useHostStore } from '../../host/hostStore';
import { HostPage } from '../pages/HostPage';

vi.mock('../../api/hostApi', () => ({
  hostApi: { view: vi.fn(), setJoinQrVisible: vi.fn(), games: vi.fn() },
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
  activity: [],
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
    render(<HostPage />);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Zobraziť QR kód na veľkej obrazovke' }),
    );

    await waitFor(() => expect(hostApi.setJoinQrVisible).toHaveBeenCalledWith('tok', 's1', true));
  });

  it('offers to hide it again when it is on, and not at all after the game finished', async () => {
    vi.mocked(hostApi.view).mockResolvedValue({ ...view, joinQrVisible: true });
    const { unmount } = render(<HostPage />);
    expect(
      await screen.findByRole('button', { name: 'Skryť QR kód na veľkej obrazovke' }),
    ).toBeInTheDocument();
    unmount();

    vi.mocked(hostApi.view).mockResolvedValue({ ...view, status: 'FINISHED', joinQrVisible: true });
    render(<HostPage />);
    await screen.findByText('Skončila');
    expect(
      screen.queryByRole('button', { name: /QR kód na veľkej obrazovke/ }),
    ).not.toBeInTheDocument();
  });
});
