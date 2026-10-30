import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ContentRepository } from '../../domain/ports.js';
import type { Game } from '../../domain/question.js';
import { gameSchema } from './contentSchema.js';

/** Serves game packs from a directory of JSON files, one game per file, validated at startup. */
export class JsonContentRepository implements ContentRepository {
  private constructor(private readonly games: Game[]) {}

  static async load(directory: string): Promise<JsonContentRepository> {
    const files = (await readdir(directory).catch(() => [] as string[]))
      .filter((file) => file.endsWith('.json'))
      .sort();

    const games: Game[] = [];
    for (const file of files) {
      const raw = JSON.parse(await readFile(join(directory, file), 'utf8')) as unknown;
      const parsed = gameSchema.safeParse(raw);
      if (!parsed.success) {
        throw new Error(`Invalid game pack ${file}: ${parsed.error.message}`);
      }
      games.push(parsed.data as Game);
    }

    const ids = games.map((game) => game.id);
    if (new Set(ids).size !== ids.length) throw new Error('Duplicate game ids in content packs');
    return new JsonContentRepository(games);
  }

  async listGames(): Promise<Game[]> {
    return this.games;
  }

  async findGame(gameId: string): Promise<Game | null> {
    return this.games.find((game) => game.id === gameId) ?? null;
  }
}
