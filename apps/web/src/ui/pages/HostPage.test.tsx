import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { hostApi } from '../../api/hostApi';
import { useHostStore } from '../../host/hostStore';
import { HostPage } from './HostPage';

vi.mock('../../api/hostApi', () => ({
  hostApi: { login: vi.fn(), create: vi.fn(), view: vi.fn(), games: vi.fn(), action: vi.fn() },
}));
vi.mock('../../realtime/useRealtime', () => ({ useRealtime: () => 'open' }));

describe('HostPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useHostStore.setState({ token: null, sessionId: null });
  });

  it('lets the host show and hide the typed password', () => {
    render(
      <MemoryRouter>
        <HostPage />
      </MemoryRouter>,
    );
    const field = screen.getByLabelText('Heslo');

    expect(field).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Zobraziť heslo' }));
    expect(field).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Skryť heslo' }));
    expect(field).toHaveAttribute('type', 'password');
  });

  it('asks for the password and rejects a wrong one', async () => {
    vi.mocked(hostApi.login).mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Wrong password'));
    render(
      <MemoryRouter>
        <HostPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Heslo'), { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prihlásiť sa' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Nesprávne heslo.');
    expect(useHostStore.getState().token).toBeNull();
  });

  const sessionDto = {
    id: 's1',
    pin: '123456',
    status: 'LOBBY' as const,
    durationMs: 1,
    maxTeamSize: 3,
    teamSelection: 'AUTO' as const,
    teams: [],
    players: [],
  };

  async function signIn() {
    vi.mocked(hostApi.login).mockResolvedValue({ token: 'tok' });
    vi.mocked(hostApi.games).mockResolvedValue([
      {
        id: 'emoji',
        type: 'emoji-quiz',
        title: 'Emoji',
        questionCount: 60,
        categoryCounts: { film: 20, facts: 40 },
        categorySeconds: { film: 600, facts: 1200 },
      },
      {
        id: 'music',
        type: 'music-quiz',
        title: 'Hudba',
        questionCount: 30,
        categoryCounts: { facts: 30 },
        categorySeconds: { facts: 900 },
      },
    ]);
    vi.mocked(hostApi.create).mockResolvedValue(sessionDto);
    vi.mocked(hostApi.view).mockReturnValue(new Promise(() => undefined));
    render(
      <MemoryRouter>
        <HostPage />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Heslo'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prihlásiť sa' }));
    await screen.findByLabelText('Dĺžka hry (minúty)');
  }

  it('creates a session with the defaults: 6 questions per game, limited teams and a timer', async () => {
    await signIn();

    fireEvent.click(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' }));

    await waitFor(() => expect(useHostStore.getState().sessionId).toBe('s1'));
    expect(hostApi.create).toHaveBeenCalledWith('tok', {
      durationMinutes: 35,
      maxTeamSize: 4,
      teamSelection: 'PLAYERS',
      questionLimit: 6,
      gameLimits: {},
      bonusAttempts: 10,
      joinQrVisible: true,
    });
  });

  it('tells how many questions each team will play', async () => {
    await signIn();
    expect(screen.getByText('Otázok na tím: 12 (hier: 2).')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Počet otázok na každú hru'), {
      target: { value: '10' },
    });

    expect(screen.getByText('Otázok na tím: 20 (hier: 2).')).toBeInTheDocument();
  });

  it('recommends a duration but allows a shorter one with a warning', async () => {
    await signIn();
    expect(screen.getByText(/Odporúčané \d+ min/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Dĺžka hry (minúty)'), { target: { value: '3' } });

    expect(screen.getByText(/Kratšie než odporúčaných/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' })).toBeEnabled();
  });

  it('creates and starts the game in one step', async () => {
    vi.mocked(hostApi.action).mockResolvedValue(sessionDto);
    await signIn();

    fireEvent.click(screen.getByRole('button', { name: 'Vytvoriť a hneď spustiť' }));

    await waitFor(() => expect(useHostStore.getState().sessionId).toBe('s1'));
    expect(hostApi.action).toHaveBeenCalledWith('tok', 's1', 'start');
  });

  it('does not start the game when only creating it', async () => {
    await signIn();

    fireEvent.click(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' }));

    await waitFor(() => expect(useHostStore.getState().sessionId).toBe('s1'));
    expect(hostApi.action).not.toHaveBeenCalled();
  });

  it('can create a game without a timer, without a team limit and with all questions', async () => {
    await signIn();

    fireEvent.click(screen.getByLabelText('Bez časomiery (hru ukončíš ručne)'));
    fireEvent.click(screen.getByLabelText('Neobmedzovať veľkosť tímu'));
    fireEvent.click(screen.getByLabelText('Použiť všetky otázky'));
    fireEvent.click(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' }));

    await waitFor(() => expect(hostApi.create).toHaveBeenCalled());
    expect(hostApi.create).toHaveBeenCalledWith('tok', {
      durationMinutes: null,
      maxTeamSize: null,
      teamSelection: 'PLAYERS',
      questionLimit: null,
      gameLimits: {},
      bonusAttempts: 10,
      joinQrVisible: true,
    });
  });

  it('sends per-game limits and the chosen team size and mode', async () => {
    await signIn();

    fireEvent.change(screen.getByLabelText('Dĺžka hry (minúty)'), { target: { value: '45' } });
    fireEvent.change(screen.getByLabelText('Najviac hráčov v tíme'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('radio', { name: /Automaticky pri štarte/ }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Hudba' }), {
      target: { value: '10' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' }));

    await waitFor(() => expect(hostApi.create).toHaveBeenCalled());
    expect(hostApi.create).toHaveBeenCalledWith('tok', {
      durationMinutes: 45,
      maxTeamSize: 3,
      teamSelection: 'AUTO',
      questionLimit: 6,
      gameLimits: { music: 10 },
      bonusAttempts: 10,
      joinQrVisible: true,
    });
  });

  it('refuses limits above the number of available questions', async () => {
    await signIn();

    fireEvent.change(screen.getByLabelText('Počet otázok na každú hru'), {
      target: { value: '61' },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Zadaj číslo od 1 do 60.');
    expect(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Počet otázok na každú hru'), {
      target: { value: '20' },
    });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Hudba' }), {
      target: { value: '31' },
    });
    expect(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' })).toBeDisabled();
  });

  it('keeps a team limit for automatic teams', async () => {
    await signIn();

    fireEvent.click(screen.getByRole('radio', { name: /Automaticky pri štarte/ }));

    expect(screen.getByLabelText(/Neobmedzovať veľkosť tímu/)).toBeDisabled();
  });

  it('narrows the available questions to the chosen topics and sends them', async () => {
    await signIn();

    fireEvent.click(screen.getByLabelText('Film'));
    expect(screen.getByText(/Najviac 40/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Počet otázok na každú hru'), {
      target: { value: '41' },
    });
    expect(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Počet otázok na každú hru'), {
      target: { value: '20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' }));

    await waitFor(() => expect(hostApi.create).toHaveBeenCalled());
    expect(hostApi.create).toHaveBeenCalledWith(
      'tok',
      expect.objectContaining({
        categories: ['games', 'programming', 'sport', 'facts', 'slovakia'],
      }),
    );
  });

  it('requires at least one topic and leaves out games without questions in the topics', async () => {
    await signIn();

    for (const topic of ['Film', 'Hry', 'Programovanie', 'Šport', 'Fakty', 'Slovensko']) {
      fireEvent.click(screen.getByLabelText(topic));
    }
    expect(screen.getByText('Vyber aspoň jeden okruh.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' })).toBeDisabled();

    fireEvent.click(screen.getByLabelText('Film'));
    expect(screen.getByText('bez otázok')).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Hudba' })).toBeDisabled();
  });

  it('lets the host leave games out of the competition', async () => {
    await signIn();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Hudba' }));
    expect(screen.getByRole('spinbutton', { name: 'Hudba' })).toBeDisabled();
    expect(screen.getByText('vypnutá')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' }));

    await waitFor(() => expect(hostApi.create).toHaveBeenCalled());
    expect(hostApi.create).toHaveBeenCalledWith(
      'tok',
      expect.objectContaining({ gameIds: ['emoji'] }),
    );
  });

  it('requires at least one game and sends no selection when all games are used', async () => {
    await signIn();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Emoji' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hudba' }));
    expect(screen.getByText('Vyber aspoň jednu hru.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' })).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Emoji' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hudba' }));
    fireEvent.click(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' }));

    await waitFor(() => expect(hostApi.create).toHaveBeenCalled());
    expect(vi.mocked(hostApi.create).mock.calls[0]?.[1]).not.toHaveProperty('gameIds');
  });

  it('keeps the join QR code on the big screen by default and lets the host turn it off', async () => {
    await signIn();
    expect(screen.getByLabelText(/Nechať QR kód na veľkej obrazovke/)).toBeChecked();

    fireEvent.click(screen.getByLabelText(/Nechať QR kód na veľkej obrazovke/));
    fireEvent.click(screen.getByRole('button', { name: 'Vytvoriť a počkať na hráčov' }));

    await waitFor(() => expect(hostApi.create).toHaveBeenCalled());
    expect(hostApi.create).toHaveBeenCalledWith(
      'tok',
      expect.objectContaining({ joinQrVisible: false }),
    );
  });
});
