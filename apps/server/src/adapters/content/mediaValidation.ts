import { access } from 'node:fs/promises';
import { join } from 'node:path';
import type { Game } from '../../domain/question.js';

/** Returns a message for every question whose media file does not exist. */
export async function findMissingMedia(games: Game[], mediaDirectory: string): Promise<string[]> {
  const problems: string[] = [];
  for (const game of games) {
    for (const question of game.questions) {
      if (!question.media) continue;
      const exists = await access(join(mediaDirectory, question.media)).then(
        () => true,
        () => false,
      );
      if (!exists) problems.push(`${game.id}/${question.id}: missing media ${question.media}`);
    }
  }
  return problems;
}
