import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { hostApi } from '../../api/hostApi';
import { useHostStore } from '../../host/hostStore';
import { HostPage } from './HostPage';

vi.mock('../../api/hostApi', () => ({
  hostApi: { login: vi.fn(), create: vi.fn(), view: vi.fn() },
}));
vi.mock('../../realtime/useRealtime', () => ({ useRealtime: () => 'open' }));

describe('HostPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useHostStore.setState({ token: null, sessionId: null });
  });

  it('asks for the password and rejects a wrong one', async () => {
    vi.mocked(hostApi.login).mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Wrong password'));
    render(<HostPage />);

    fireEvent.change(screen.getByLabelText('Heslo'), { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prihlásiť sa' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Nesprávne heslo.');
    expect(useHostStore.getState().token).toBeNull();
  });

  it('creates a session with the chosen team size and mode after login', async () => {
    vi.mocked(hostApi.login).mockResolvedValue({ token: 'tok' });
    vi.mocked(hostApi.create).mockResolvedValue({
      id: 's1',
      pin: '123456',
      status: 'LOBBY',
      durationMs: 1,
      maxTeamSize: 3,
      teamSelection: 'AUTO',
      teams: [],
      players: [],
    });
    vi.mocked(hostApi.view).mockReturnValue(new Promise(() => undefined));
    render(<HostPage />);

    fireEvent.change(screen.getByLabelText('Heslo'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prihlásiť sa' }));

    fireEvent.change(await screen.findByLabelText('Dĺžka hry (minúty)'), {
      target: { value: '45' },
    });
    fireEvent.change(screen.getByLabelText('Najviac hráčov v tíme'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('radio', { name: /Automaticky pri štarte/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Vytvoriť hru' }));

    await waitFor(() => expect(useHostStore.getState().sessionId).toBe('s1'));
    expect(hostApi.create).toHaveBeenCalledWith('tok', {
      durationMinutes: 45,
      maxTeamSize: 3,
      teamSelection: 'AUTO',
    });
  });
});
