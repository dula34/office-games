import { describe, expect, it } from 'vitest';
import type { Game } from '../domain/question.js';
import { createTestApp, startedSession } from '../testing/testKit.js';

const puzzles: Game = {
  id: 'puzzles',
  type: 'sort-it',
  title: 'Puzzles',
  questions: [
    {
      id: 'p1',
      answerType: 'order',
      prompt: 'Order by size',
      options: ['Cat', 'Ant', 'Elephant'],
      correctOrder: [1, 0, 2],
      explanation: 'Ant, cat, elephant.',
      timeLimitSec: 40,
    },
    {
      id: 'p2',
      answerType: 'pairs',
      prompt: 'Capitals',
      left: ['Slovakia', 'Austria'],
      right: ['Vienna', 'Bratislava'],
      correctMatches: [1, 0],
      explanation: '',
      timeLimitSec: 40,
    },
    {
      id: 'p3',
      answerType: 'line',
      prompt: 'Bug',
      lines: ['a()', 'b()', 'c()'],
      correctLine: 2,
      explanation: '',
      timeLimitSec: 40,
    },
    {
      id: 'p4',
      answerType: 'choice',
      prompt: 'Who am I?',
      options: ['Mars', 'Venus'],
      correctIndex: 0,
      hints: ['fourth planet', 'red', 'two moons'],
      explanation: '',
      timeLimitSec: 40,
    },
  ],
};

async function setup() {
  const app = createTestApp([puzzles]);
  const ctx = await startedSession(app);
  await app.playService.openGame(ctx.sessionId, ctx.foxes.id, 'puzzles');
  return { app, ...ctx };
}

type Context = Awaited<ReturnType<typeof setup>>;

/** Teams play the questions in their own order, so let the ones before `id` run out of time. */
async function openQuestion({ app, sessionId, foxes }: Context, id: string) {
  for (;;) {
    const { question } = await app.playService.getGameState(sessionId, foxes.id, 'puzzles');
    if (question?.id === id) break;
    await app.playService.openQuestion(sessionId, foxes.id, 'puzzles', question?.id as string);
    app.clock.advance(41_000);
    await app.playService.getGameState(sessionId, foxes.id, 'puzzles');
  }
  return app.playService.openQuestion(sessionId, foxes.id, 'puzzles', id);
}

describe('puzzle questions', () => {
  it('shows the items to arrange but never the solution', async () => {
    const { app, sessionId, foxes } = await setup();
    const seen: unknown[] = [];

    // Play through the whole game, letting every question run out of time.
    for (;;) {
      const { question } = await app.playService.getGameState(sessionId, foxes.id, 'puzzles');
      if (!question) break;
      seen.push(
        (await app.playService.openQuestion(sessionId, foxes.id, 'puzzles', question.id)).question,
      );
      app.clock.advance(41_000);
    }

    const text = JSON.stringify(seen);
    expect(text).toContain('Elephant');
    expect(text).toContain('Bratislava');
    expect(text).toContain('c()');
    expect(text).not.toContain('correctOrder');
    expect(text).not.toContain('correctMatches');
    expect(text).not.toContain('correctLine');
  });

  it('scores an ordering, then reveals the solution with the items', async () => {
    const ctx = await setup();
    const state = await openQuestion(ctx, 'p1');
    const options = state.question?.options ?? [];
    expect(state.question?.answerType).toBe('order');
    expect([...options].sort()).toEqual(['Ant', 'Cat', 'Elephant']);
    const expectedOrder = ['Ant', 'Cat', 'Elephant'].map((item) => options.indexOf(item));

    const reveal = await ctx.app.playService.submitAnswer(
      ctx.sessionId,
      ctx.foxes.id,
      'puzzles',
      ctx.marek.id,
      'p1',
      { type: 'order', order: expectedOrder },
    );

    expect(reveal).toMatchObject({
      isCorrect: true,
      options,
      correctAnswer: { type: 'order', order: expectedOrder },
    });
  });

  it('serves a matching question as two columns and rejects an invalid pairing', async () => {
    const ctx = await setup();
    const state = await openQuestion(ctx, 'p2');

    expect(state.question?.pairs?.left).toEqual(['Slovakia', 'Austria']);
    expect([...(state.question?.pairs?.right ?? [])].sort()).toEqual(['Bratislava', 'Vienna']);
    await expect(
      ctx.app.playService.submitAnswer(ctx.sessionId, ctx.foxes.id, 'puzzles', ctx.marek.id, 'p2', {
        type: 'pairs',
        matches: [1, 1],
      }),
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
  });
});

describe('progressive hints', () => {
  it('shows the first hint only once the question is open and the next on request', async () => {
    const ctx = await setup();
    const { app, sessionId, foxes } = ctx;
    // Walk up to the riddle without opening it.
    for (;;) {
      const { question } = await app.playService.getGameState(sessionId, foxes.id, 'puzzles');
      if (question?.id === 'p4') break;
      await openQuestion(ctx, question?.id as string);
      app.clock.advance(41_000);
    }

    const closed = await app.playService.getGameState(sessionId, foxes.id, 'puzzles');
    expect(closed.question).toMatchObject({ opened: false, hintsTotal: 3 });
    expect(closed.question?.hints).toBeUndefined();

    const opened = await app.playService.openQuestion(sessionId, foxes.id, 'puzzles', 'p4');
    expect(opened.question?.hints).toEqual(['fourth planet']);

    const more = await app.playService.revealHint(sessionId, foxes.id, 'puzzles', 'p4');
    expect(more.question?.hints).toEqual(['fourth planet', 'red']);
  });

  it('pays less for the answer after a hint and shows every hint afterwards', async () => {
    const ctx = await setup();
    const state = await openQuestion(ctx, 'p4');
    const marsIndex = state.question?.options?.indexOf('Mars') ?? 0;
    await ctx.app.playService.revealHint(ctx.sessionId, ctx.foxes.id, 'puzzles', 'p4');

    const reveal = await ctx.app.playService.submitAnswer(
      ctx.sessionId,
      ctx.foxes.id,
      'puzzles',
      ctx.marek.id,
      'p4',
      { type: 'choice', index: marsIndex },
    );

    expect(reveal).toMatchObject({
      isCorrect: true,
      basePoints: 67,
      hints: ['fourth planet', 'red', 'two moons'],
    });
  });

  it('does not offer more hints than the question has', async () => {
    const ctx = await setup();
    await openQuestion(ctx, 'p4');
    const { app, sessionId, foxes } = ctx;

    await app.playService.revealHint(sessionId, foxes.id, 'puzzles', 'p4');
    await app.playService.revealHint(sessionId, foxes.id, 'puzzles', 'p4');
    const last = await app.playService.revealHint(sessionId, foxes.id, 'puzzles', 'p4');

    expect(last.question?.hints).toHaveLength(3);
  });
});
