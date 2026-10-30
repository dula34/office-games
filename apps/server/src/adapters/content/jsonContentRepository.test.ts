import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { JsonContentRepository } from './jsonContentRepository.js';

const validGame = {
  id: 'emoji',
  type: 'emoji-quiz',
  title: 'Emoji Quiz',
  questions: [
    {
      id: 'e1',
      answerType: 'choice',
      prompt: 'Which movie?',
      options: ['A', 'B'],
      correctIndex: 1,
      explanation: 'Because',
      timeLimitSec: 30,
    },
    {
      id: 'e2',
      answerType: 'boolean',
      prompt: 'True?',
      correct: true,
      explanation: '',
      timeLimitSec: 15,
    },
    {
      id: 'e3',
      answerType: 'number',
      prompt: 'How many?',
      correct: 42,
      explanation: '',
      timeLimitSec: 40,
    },
  ],
};

describe('JsonContentRepository', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'office-games-content-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('loads valid packs', async () => {
    await writeFile(join(directory, 'emoji.json'), JSON.stringify(validGame));
    const repository = await JsonContentRepository.load(directory);

    expect((await repository.listGames()).map((game) => game.id)).toEqual(['emoji']);
    expect((await repository.findGame('emoji'))?.questions).toHaveLength(3);
    expect(await repository.findGame('missing')).toBeNull();
  });

  it('returns no games for a missing directory', async () => {
    const repository = await JsonContentRepository.load(join(directory, 'nope'));

    expect(await repository.listGames()).toEqual([]);
  });

  it('rejects a correctIndex outside the options', async () => {
    const broken = structuredClone(validGame);
    (broken.questions[0] as { correctIndex: number }).correctIndex = 5;
    await writeFile(join(directory, 'broken.json'), JSON.stringify(broken));

    await expect(JsonContentRepository.load(directory)).rejects.toThrow(/broken\.json/);
  });

  it('rejects duplicate question ids and duplicate game ids', async () => {
    const duplicateQuestions = structuredClone(validGame);
    duplicateQuestions.questions[1]!.id = 'e1';
    await writeFile(join(directory, 'dup-questions.json'), JSON.stringify(duplicateQuestions));
    await expect(JsonContentRepository.load(directory)).rejects.toThrow();

    await rm(join(directory, 'dup-questions.json'));
    await writeFile(join(directory, 'a.json'), JSON.stringify(validGame));
    await writeFile(join(directory, 'b.json'), JSON.stringify(validGame));
    await expect(JsonContentRepository.load(directory)).rejects.toThrow(/Duplicate game ids/);
  });
});
