import { InMemorySessionRepository } from '../adapters/persistence/inMemorySessionRepository.js';
import { HistoryService } from '../application/historyService.js';
import { PlayService } from '../application/playService.js';
import { SessionLifecycle } from '../application/sessionLifecycle.js';
import { SessionService } from '../application/sessionService.js';
import type {
  Clock,
  ContentRepository,
  DomainEvent,
  EventBus,
  IdGenerator,
  Randomizer,
} from '../domain/ports.js';
import type { Game } from '../domain/question.js';

export class FakeClock implements Clock {
  constructor(private current = 0) {}

  now(): number {
    return this.current;
  }

  advance(ms: number): void {
    this.current += ms;
  }
}

export class SequentialIds implements IdGenerator {
  private counter = 0;
  private pins = 0;
  private tokens = 0;

  newId(): string {
    return `id-${++this.counter}`;
  }

  newPin(): string {
    return String(100_000 + ++this.pins);
  }

  newToken(): string {
    return `tok-${++this.tokens}`;
  }
}

/** Deterministic randomness: keeps the order and numbers team names. */
export class FakeRandomizer implements Randomizer {
  shuffle<T>(items: readonly T[]): T[] {
    return [...items];
  }

  teamName(taken: readonly string[]): string {
    let number = taken.length + 1;
    while (taken.includes(`Auto ${number}`)) number++;
    return `Auto ${number}`;
  }
}

export class RecordingEventBus implements EventBus {
  readonly events: DomainEvent[] = [];

  publish(event: DomainEvent): void {
    this.events.push(event);
  }
}

export class StaticContentRepository implements ContentRepository {
  constructor(private readonly games: Game[]) {}

  async listGames(): Promise<Game[]> {
    return this.games;
  }

  async findGame(gameId: string): Promise<Game | null> {
    return this.games.find((game) => game.id === gameId) ?? null;
  }
}

export const MINUTE = 60_000;

export const quizGame: Game = {
  id: 'quiz',
  type: 'general-knowledge',
  title: 'Quiz',
  questions: [
    {
      id: 'qz1',
      answerType: 'choice',
      prompt: 'Capital of Slovakia?',
      options: ['Košice', 'Bratislava'],
      correctIndex: 1,
      explanation: 'Bratislava is the capital.',
      timeLimitSec: 30,
    },
    {
      id: 'qz2',
      answerType: 'boolean',
      prompt: 'The sun is a star.',
      correct: true,
      explanation: 'It is.',
      timeLimitSec: 20,
    },
  ],
};

export const guessGame: Game = {
  id: 'guess',
  type: 'estimation',
  title: 'Estimation',
  questions: [
    {
      id: 'gs1',
      answerType: 'number',
      prompt: 'How many bones?',
      correct: 206,
      explanation: 'Adults have 206.',
      timeLimitSec: 40,
    },
  ],
};

export function createTestApp(games: Game[] = [quizGame, guessGame]) {
  const clock = new FakeClock(1_000_000);
  const events = new RecordingEventBus();
  const sessions = new InMemorySessionRepository();
  const content = new StaticContentRepository(games);
  const lifecycle = new SessionLifecycle({
    sessions,
    content,
    clock,
    events,
    ids: new SequentialIds(),
    random: new FakeRandomizer(),
  });
  return {
    clock,
    events,
    sessions,
    sessionService: new SessionService(lifecycle),
    historyService: new HistoryService(sessions, content),
    playService: new PlayService(lifecycle),
  };
}

/** A running session with one player per team (Foxes, Wolves). */
export async function startedSession(app: ReturnType<typeof createTestApp>) {
  const created = await app.sessionService.createSession({
    durationMinutes: 60,
    teamNames: ['Foxes', 'Wolves'],
  });
  const [foxes, wolves] = created.teams as [(typeof created.teams)[0], (typeof created.teams)[0]];
  const marek = await app.sessionService.joinSession({
    pin: created.pin,
    name: 'Marek',
    teamId: foxes.id,
  });
  const jana = await app.sessionService.joinSession({
    pin: created.pin,
    name: 'Jana',
    teamId: wolves.id,
  });
  await app.sessionService.start(created.id);
  return {
    sessionId: created.id,
    pin: created.pin,
    foxes,
    wolves,
    marek: marek.player,
    jana: jana.player,
  };
}
