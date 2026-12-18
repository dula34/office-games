import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionOverviewView } from '@office-games/shared';
import { playerApi } from '../../api/playerApi';
import { DisplayPage } from './DisplayPage';

vi.mock('../../api/playerApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/playerApi')>();
  return { ...original, playerApi: { lobby: vi.fn() } };
});
vi.mock('../../realtime/useRealtime', () => ({ useRealtime: () => 'open' }));

const noStats = {
  answered: 0,
  correct: 0,
  wrong: 0,
  expired: 0,
  totalQuestions: 20,
  progressPct: 0,
};

const base: SessionOverviewView = {
  sessionId: 's1',
  pin: '123456',
  joinUrl: 'http://localhost/?pin=123456',
  joinQrVisible: false,
  maxTeamSize: 4,
  teamSelection: 'PLAYERS',
  unassignedCount: 0,
  status: 'RUNNING',
  durationMs: 3_600_000,
  remainingMs: 2_052_000,
  elapsedMs: 1_548_000,
  gameCount: 8,
  answeredTotal: 13,
  leaderboardHidden: false,
  teams: [
    { id: 't1', name: 'Foxes', avatar: 'fox', memberCount: 2, members: ['Anna', 'Ben'] },
    { id: 't2', name: 'Wolves', avatar: 'wolf', memberCount: 3, members: ['Eva', 'Ivo', 'Jan'] },
  ],
  leaderboard: [
    {
      teamId: 't2',
      stats: { ...noStats, answered: 8, correct: 6, wrong: 2, progressPct: 40 },
      score: 300,
      lastScoredAtActiveMs: 5_000,
      completedGames: 1,
      rank: 1,
    },
    {
      teamId: 't1',
      stats: { ...noStats, answered: 3, correct: 1, wrong: 2, progressPct: 15 },
      score: 120,
      lastScoredAtActiveMs: 9_000,
      completedGames: 0,
      rank: 2,
    },
  ],
  highlights: [
    {
      kind: 'STREAK',
      teamId: 't2',
      teamName: 'Wolves',
      teamAvatar: 'wolf',
      gameTitle: '',
      value: 5,
      otherTeamName: null,
      atActiveMs: 65_000,
    },
    {
      kind: 'LEAD_CHANGE',
      teamId: 't2',
      teamName: 'Wolves',
      teamAvatar: 'wolf',
      gameTitle: '',
      value: 0,
      otherTeamName: 'Foxes',
      atActiveMs: 60_000,
    },
  ],
  awards: [
    {
      kind: 'MVP',
      teamId: 't2',
      playerName: 'Jana',
      teamName: 'Wolves',
      teamAvatar: 'wolf',
      value: 7,
    },
  ],
  finale: null,
};

function renderDisplay(view: Partial<SessionOverviewView> = {}) {
  vi.mocked(playerApi.lobby).mockResolvedValue({ ...base, ...view, serverTimeMs: 0 });
  return render(
    <MemoryRouter initialEntries={['/display/123456']}>
      <Routes>
        <Route path="/display/:pin" element={<DisplayPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DisplayPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('shows the PIN and joined teams while waiting for the start', async () => {
    renderDisplay({ status: 'LOBBY' });

    expect(await screen.findByText('123456')).toBeInTheDocument();
    expect(screen.getByText('Čakáme na štart hry')).toBeInTheDocument();
    expect(screen.getByText('Wolves')).toBeInTheDocument();
  });

  it('ranks teams and shows highlights and awards while running', async () => {
    renderDisplay();

    expect(await screen.findByText('Poradie tímov')).toBeInTheDocument();
    expect(screen.getByText('300')).toBeInTheDocument();
    expect(screen.getByText(/5 správnych odpovedí v rade/)).toBeInTheDocument();
    expect(screen.getByText(/predbehli tím Foxes/)).toBeInTheDocument();
    expect(screen.getByText('Jana')).toBeInTheDocument();
    expect(screen.getByText('7 správnych odpovedí')).toBeInTheDocument();
  });

  it('announces finished games and bonus runs', async () => {
    const moment = {
      teamId: 't2',
      teamName: 'Wolves',
      teamAvatar: 'wolf',
      otherTeamName: null,
    };
    renderDisplay({
      highlights: [
        { ...moment, kind: 'BONUS_RUN', gameTitle: '', value: 4, atActiveMs: 90_000 },
        {
          ...moment,
          kind: 'PERFECT_GAME',
          gameTitle: 'Emoji kvíz',
          value: 800,
          atActiveMs: 80_000,
        },
      ],
    });

    expect(await screen.findByText(/Emoji kvíz bez chyby \(800 b\)/)).toBeInTheDocument();
    expect(screen.getByText(/preleteli 4 prekážok/)).toBeInTheDocument();
  });

  it('hides scores when the host hides the leaderboard', async () => {
    renderDisplay({
      leaderboardHidden: true,
      highlights: [],
      leaderboard: base.leaderboard.map((entry) => ({ ...entry, score: 0 })),
    });

    expect(await screen.findByText(/Poradie je skryté/)).toBeInTheDocument();
    expect(screen.getAllByText('?')).toHaveLength(2);
  });

  it('shows the final results when the session finished', async () => {
    renderDisplay({ status: 'FINISHED', remainingMs: 0 });

    expect(await screen.findByText('Konečné výsledky')).toBeInTheDocument();
    expect(screen.queryByText('Zlomové momenty')).not.toBeInTheDocument();
  });

  it('shows the closing statistics next to the final results', async () => {
    renderDisplay({
      status: 'FINISHED',
      remainingMs: 0,
      finale: {
        answered: 40,
        accuracyPct: 65,
        highlights: [
          {
            kind: 'LEAD_CHANGES',
            teamName: null,
            teamAvatar: null,
            playerName: null,
            detail: null,
            value: 4,
          },
        ],
      },
    });

    expect(await screen.findByText('Zaujímavosti z hry')).toBeInTheDocument();
    expect(screen.getByText('Vedenie sa zmenilo 4×')).toBeInTheDocument();
    expect(screen.getByText('40 odpovedí · 65 % správnych')).toBeInTheDocument();
  });

  it('counts the elapsed time up when the game has no time limit', async () => {
    renderDisplay({ durationMs: null, remainingMs: null, elapsedMs: 5 * 60_000, status: 'PAUSED' });

    expect(await screen.findByText('Uplynulo')).toBeInTheDocument();
    expect(screen.getByText('5:00')).toBeInTheDocument();
  });

  it('keeps a join QR card during the game only when the host switched it on', async () => {
    renderDisplay({ joinQrVisible: true });
    expect(await screen.findByText('Pridaj sa aj teraz')).toBeInTheDocument();
  });

  it('shows no join card during the game by default and none after the game finished', async () => {
    const { unmount } = renderDisplay();
    await screen.findByText('Poradie tímov');
    expect(screen.queryByText('Pridaj sa aj teraz')).not.toBeInTheDocument();
    unmount();

    renderDisplay({ joinQrVisible: true, status: 'FINISHED', remainingMs: 0 });
    await screen.findByText('Konečné výsledky');
    expect(screen.queryByText('Pridaj sa aj teraz')).not.toBeInTheDocument();
  });

  it('explains how to join a game that was started without any player', async () => {
    renderDisplay({ teams: [], leaderboard: [], highlights: [], awards: [], answeredTotal: 0 });

    expect(await screen.findByText('Zatiaľ nikto nehrá')).toBeInTheDocument();
    expect(screen.getByText(/Hra už beží/)).toHaveTextContent('123456');
  });
});
