import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GAME_TYPES, parseRtttl } from '@office-games/shared';
import { loadConfig } from '../../config.js';
import { JsonContentRepository } from './jsonContentRepository.js';
import { findMissingMedia } from './mediaValidation.js';

const QUESTIONS_PER_GAME = 30;
const config = loadConfig({});

describe('shipped content', () => {
  it('has valid packs with the expected number of questions', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();

    expect(games.length).toBeGreaterThan(0);
    for (const game of games) {
      expect(game.questions, game.id).toHaveLength(QUESTIONS_PER_GAME);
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

  it('ships valid melodies for every music question', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();
    const music = games.find((game) => game.type === 'music-quiz');
    if (!music) return;

    for (const question of music.questions) {
      const raw = await readFile(join(config.mediaDirectory, question.media as string), 'utf8');
      expect(() => parseRtttl(raw), question.id).not.toThrow();
    }
  });

  it('contains all eight games', async () => {
    const games = await (await JsonContentRepository.load(config.contentDirectory)).listGames();

    expect(games.map((game) => game.type).sort()).toEqual(
      GAME_TYPES.filter((type) => type !== 'weird-facts').sort(),
    );
  });
});
