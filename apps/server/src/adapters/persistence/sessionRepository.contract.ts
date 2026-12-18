import { beforeEach, describe, expect, it } from 'vitest';
import { createProgress, openQuestion, submitAnswer } from '../../domain/gameProgress.js';
import type { SessionRepository } from '../../domain/ports.js';
import type { Game } from '../../domain/question.js';
import {
  createSession,
  endSession,
  joinPlayer,
  setLeaderboardHidden,
  startSession,
} from '../../domain/session.js';

const game: Game = {
  id: 'g1',
  type: 'general-knowledge',
  title: 'Quiz',
  questions: [
    {
      id: 'q1',
      answerType: 'choice',
      prompt: 'Pick B',
      options: ['A', 'B'],
      correctIndex: 1,
      explanation: 'B is right',
      timeLimitSec: 30,
    },
  ],
};

function sampleSession() {
  let session = createSession({
    id: 's1',
    pin: '111111',
    durationMs: 3_600_000,
    teams: [
      { id: 't1', name: 'Foxes' },
      { id: 't2', name: 'Wolves' },
    ],
  });
  session = joinPlayer(session, { id: 'p1', name: 'Marek', teamId: 't1' });
  session = joinPlayer(session, { id: 'p2', name: 'Jana', teamId: null });
  return startSession(session, 1_000);
}

/** Shared behaviour every SessionRepository implementation must satisfy. */
export function sessionRepositoryContract(name: string, create: () => SessionRepository): void {
  describe(`${name} SessionRepository`, () => {
    let repository: SessionRepository;

    beforeEach(() => {
      repository = create();
    });

    it('returns null for unknown sessions', async () => {
      expect(await repository.findById('nope')).toBeNull();
      expect(await repository.findByPin('000000')).toBeNull();
    });

    it('round-trips a session with teams and players', async () => {
      const session = sampleSession();
      await repository.save(session);

      expect(await repository.findById('s1')).toEqual(session);
      expect(await repository.findByPin('111111')).toEqual(session);
    });

    it('round-trips sessions without limits and with question plans', async () => {
      const unlimited = createSession({
        id: 'u1',
        pin: '333333',
        durationMs: null,
        maxTeamSize: null,
        questionLimit: 20,
        gameLimits: { g1: 5 },
        categories: ['film', 'facts'],
        enabledGames: ['g1', 'g3'],
        joinQrVisible: true,
      });
      const decked = { ...unlimited, id: 'u2', pin: '444444', decks: { g1: ['q1', 'q3'] } };
      await repository.save(unlimited);
      await repository.save(decked);

      expect(await repository.findById('u1')).toEqual(unlimited);
      expect(await repository.findById('u2')).toEqual(decked);
      expect((await repository.findById('u1'))?.durationMs).toBeNull();
    });

    it('persists the hidden leaderboard flag', async () => {
      await repository.save(setLeaderboardHidden(sampleSession(), true));

      expect((await repository.findById('s1'))?.leaderboardHidden).toBe(true);
    });

    it('stores bonus runs per session and team in order', async () => {
      await repository.save(sampleSession());
      const run = {
        teamId: 't1',
        playerId: 'p1',
        score: 3,
        durationMs: 5000,
        playedAtActiveMs: 100,
      };
      await repository.saveBonusRun('s1', run);
      await repository.saveBonusRun('s1', { ...run, teamId: 't2', score: 7 });
      await repository.saveBonusRun('s1', { ...run, score: 1 });

      expect((await repository.listBonusRuns('s1', 't1')).map((r) => r.score)).toEqual([3, 1]);
      expect(await repository.listBonusRuns('s1')).toHaveLength(3);
      expect(await repository.listBonusRuns('other')).toEqual([]);
    });

    it('lists only running sessions', async () => {
      await repository.save(sampleSession());
      await repository.save(
        createSession({
          id: 's2',
          pin: '222222',
          durationMs: 60_000,
          teams: [{ id: 't1', name: 'Foxes' }],
        }),
      );

      expect((await repository.listRunning()).map((session) => session.id)).toEqual(['s1']);
    });

    it('overwrites an existing session on save', async () => {
      const session = sampleSession();
      await repository.save(session);
      const updated = joinPlayer(session, { id: 'p3', name: 'Peter', teamId: 't2' });
      await repository.save(updated);

      const loaded = await repository.findById('s1');
      expect(loaded?.players.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    });

    it('stores and lists progress per session and team', async () => {
      await repository.save(sampleSession());
      const opened = openQuestion(createProgress('t1', game), 5_000);
      const answered = submitAnswer(
        opened,
        game.questions[0]!,
        { type: 'choice', index: 1 },
        'p1',
        9_000,
      );
      await repository.saveProgress('s1', answered.progress);
      await repository.saveProgress('s1', createProgress('t2', game));

      expect(await repository.findProgress('s1', 't1', 'g1')).toEqual(answered.progress);
      expect(await repository.findProgress('s1', 't1', 'other')).toBeNull();
      expect(await repository.listProgress('s1')).toHaveLength(2);
      expect((await repository.listProgress('s1', 't2')).map((p) => p.teamId)).toEqual(['t2']);
      expect(await repository.listProgress('other-session')).toEqual([]);
    });

    it('lists unfinished sessions that were idle for too long', async () => {
      await repository.save(sampleSession());
      await repository.touch('s1', 5_000);

      expect((await repository.listIdleSince(5_001)).map((session) => session.id)).toEqual(['s1']);
      expect(await repository.listIdleSince(5_000)).toEqual([]);

      await repository.touch('s1', 9_000);
      expect(await repository.listIdleSince(5_001)).toEqual([]);
    });

    it('does not list finished sessions as idle', async () => {
      await repository.save(endSession(sampleSession(), 2_000));
      await repository.touch('s1', 1);

      expect(await repository.listIdleSince(1_000_000)).toEqual([]);
    });

    it('deletes old finished sessions with their progress and bonus runs', async () => {
      await repository.save(endSession(sampleSession(), 2_000));
      await repository.touch('s1', 1_000);
      await repository.saveProgress('s1', createProgress('t1', game));
      await repository.saveBonusRun('s1', {
        teamId: 't1',
        playerId: 'p1',
        score: 1,
        durationMs: 5_000,
        playedAtActiveMs: 1,
      });

      expect(await repository.deleteFinishedBefore(1_000)).toBe(0);
      expect(await repository.deleteFinishedBefore(1_001)).toBe(1);

      expect(await repository.findById('s1')).toBeNull();
      expect(await repository.findByPin('111111')).toBeNull();
      expect(await repository.listProgress('s1')).toEqual([]);
      expect(await repository.listBonusRuns('s1')).toEqual([]);
    });

    it('keeps protected sessions out of the automatic cleanup', async () => {
      await repository.save(endSession(sampleSession(), 2_000));
      await repository.touch('s1', 1_000);

      expect(await repository.setProtected('s1', true)).toBe(true);
      expect(await repository.deleteFinishedBefore(1_000_000)).toBe(0);
      expect((await repository.findArchived('s1'))?.protected).toBe(true);

      await repository.setProtected('s1', false);
      expect(await repository.deleteFinishedBefore(1_000_000)).toBe(1);
    });

    it('lists the archive and deletes a session by id with its data', async () => {
      await repository.save(sampleSession());
      await repository.saveProgress('s1', createProgress('t1', game));

      expect((await repository.listArchive()).map((entry) => entry.session.id)).toEqual(['s1']);
      expect(await repository.setProtected('missing', true)).toBe(false);

      expect(await repository.deleteById('s1')).toBe(true);
      expect(await repository.deleteById('s1')).toBe(false);
      expect(await repository.findArchived('s1')).toBeNull();
      expect(await repository.listProgress('s1')).toEqual([]);
    });

    it('never deletes a session that is not finished', async () => {
      await repository.save(sampleSession());
      await repository.touch('s1', 1);

      expect(await repository.deleteFinishedBefore(1_000_000)).toBe(0);
      expect(await repository.findById('s1')).not.toBeNull();
    });

    it('keeps the hints revealed on the open question', async () => {
      await repository.save(sampleSession());
      const hinted = { ...openQuestion(createProgress('t1', game), 5_000), extraHints: 2 };
      await repository.saveProgress('s1', hinted);

      expect((await repository.findProgress('s1', 't1', 'g1'))?.extraHints).toBe(2);
    });

    it('does not share state between a stored value and the caller', async () => {
      await repository.save(sampleSession());
      const loaded = await repository.findById('s1');
      loaded?.players.push({ id: 'ghost', name: 'Ghost', teamId: null });

      expect((await repository.findById('s1'))?.players).toHaveLength(2);
    });
  });
}
