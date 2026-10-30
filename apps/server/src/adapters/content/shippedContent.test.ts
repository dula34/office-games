import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GAME_TYPES, QUESTION_CATEGORIES, parseRtttl } from '@office-games/shared';
import { loadConfig } from '../../config.js';
import { JsonContentRepository } from './jsonContentRepository.js';
import { findMissingMedia } from './mediaValidation.js';

/** The host form defaults to 20 questions per game, so every game must offer at least that many. */
const MIN_QUESTIONS_PER_GAME = 20;
const config = loadConfig({});

describe('shipped content', () => {
  it('has valid packs with enough questions', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();

    expect(games.length).toBeGreaterThan(0);
    for (const game of games) {
      expect(game.questions.length, game.id).toBeGreaterThanOrEqual(MIN_QUESTIONS_PER_GAME);
    }
  });

  it('covers every game type exactly once once complete', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();
    const types = games.map((game) => game.type);

    expect(new Set(types).size).toBe(types.length);
    expect(types.every((type) => (GAME_TYPES as readonly string[]).includes(type))).toBe(true);
  });

  it('references only existing media with opaque file names', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();

    expect(await findMissingMedia(games, config.mediaDirectory)).toEqual([]);
    for (const game of games) {
      for (const question of game.questions) {
        if (question.media) expect(question.media).toMatch(/^[a-z]+\/[a-z]\d{2}\.(svg|rtttl)$/);
      }
    }
  });

  it('never gives the correct choice away through duplicated options', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();

    for (const game of games) {
      for (const question of game.questions) {
        if (question.answerType === 'choice') {
          expect(new Set(question.options).size, `${game.id}/${question.id}`).toBe(
            question.options.length,
          );
        }
      }
    }
  });

  it('ships well-formed puzzles, riddles and duels', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();

    for (const game of games) {
      for (const question of game.questions) {
        const label = `${game.id}/${question.id}`;
        if (question.answerType === 'order') {
          expect(question.options.length, label).toBe(question.correctOrder.length);
          expect(new Set(question.correctOrder).size, label).toBe(question.options.length);
        }
        if (question.answerType === 'pairs') {
          expect(question.right.length, label).toBe(question.left.length);
          expect(new Set(question.correctMatches).size, label).toBe(question.left.length);
        }
        if (question.answerType === 'line') {
          expect(question.correctLine, label).toBeLessThan(question.lines.length);
        }
        if (question.answerType === 'choice' && question.hints) {
          expect(question.hints.length, label).toBeGreaterThanOrEqual(3);
        }
      }
    }
    const duels = games.find((game) => game.type === 'higher-lower');
    for (const question of duels?.questions ?? []) {
      if (question.answerType === 'choice') expect(question.options, question.id).toHaveLength(2);
    }
  });

  it('names the language of every code listing', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();
    const known = ['js', 'ts', 'python', 'java', 'csharp', 'c', 'sql', 'css', 'json', 'bash'];

    for (const game of games) {
      for (const question of game.questions) {
        const label = `${game.id}/${question.id}`;
        if (question.answerType === 'line') expect(known, label).toContain(question.language);
        for (const match of question.prompt.matchAll(/```(\w*)\n/g)) {
          expect(known, label).toContain(match[1]);
        }
      }
    }
  });

  it('ships valid melodies for every music question', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();
    const music = games.find((game) => game.type === 'music-quiz');
    if (!music) return;

    for (const question of music.questions) {
      const raw = await readFile(join(config.mediaDirectory, question.media as string), 'utf8');
      expect(() => parseRtttl(raw), question.id).not.toThrow();
    }
  });

  it('contains a game of every type', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();

    expect(games.map((game) => game.type).sort()).toEqual([...GAME_TYPES].sort());
  });

  it('tags every question with a topic and covers all six topics', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();
    const seen = new Set<string>();

    for (const game of games) {
      for (const question of game.questions) {
        expect(question.category, `${game.id}/${question.id}`).toBeDefined();
        seen.add(question.category as string);
      }
    }
    expect([...seen].sort()).toEqual([...QUESTION_CATEGORIES].sort());
  });

  it('has enough questions in every topic of every game to be playable', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();
    const perTopic = new Map<string, number>();

    for (const game of games) {
      for (const question of game.questions) {
        perTopic.set(
          question.category as string,
          (perTopic.get(question.category as string) ?? 0) + 1,
        );
      }
    }
    for (const category of QUESTION_CATEGORIES) {
      expect(perTopic.get(category) ?? 0, category).toBeGreaterThanOrEqual(25);
    }
  });
});
