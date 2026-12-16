import { describe, expect, it } from 'vitest';
import { DomainError } from './errors.js';
import {
  closeOpenQuestion,
  createProgress,
  currentQuestionId,
  expireIfDue,
  lastScoredAtActiveMs,
  openQuestion,
  progressPoints,
  progressStatus,
  revealHint,
  submitAnswer,
  trailingCorrect,
} from './gameProgress.js';
import type { ChoiceQuestion, Game } from './question.js';

function question(id: string): ChoiceQuestion {
  return {
    id,
    answerType: 'choice',
    prompt: id,
    options: ['A', 'B'],
    correctIndex: 1,
    explanation: '',
    timeLimitSec: 30,
  };
}

const q1 = question('q1');
const q2 = question('q2');
const game: Game = { id: 'g1', type: 'general-knowledge', title: 'Quiz', questions: [q1, q2] };
const correct = { type: 'choice', index: 1 } as const;
const wrong = { type: 'choice', index: 0 } as const;

describe('progress lifecycle', () => {
  it('starts NOT_STARTED on the first question', () => {
    const progress = createProgress('t1', game);

    expect(progressStatus(progress)).toBe('NOT_STARTED');
    expect(currentQuestionId(progress)).toBe('q1');
  });

  it('becomes IN_PROGRESS when a question is opened and COMPLETED after the last answer', () => {
    let progress = openQuestion(createProgress('t1', game), 0);
    expect(progressStatus(progress)).toBe('IN_PROGRESS');

    progress = submitAnswer(progress, q1, correct, 'p1', 5_000).progress;
    expect(progressStatus(progress)).toBe('IN_PROGRESS');
    expect(currentQuestionId(progress)).toBe('q2');

    progress = openQuestion(progress, 6_000);
    progress = submitAnswer(progress, q2, wrong, 'p1', 7_000).progress;
    expect(progressStatus(progress)).toBe('COMPLETED');
    expect(currentQuestionId(progress)).toBeNull();
  });

  it('cannot open a completed game', () => {
    let progress = openQuestion(createProgress('t1', game), 0);
    progress = submitAnswer(progress, q1, correct, 'p1', 1_000).progress;
    progress = openQuestion(progress, 2_000);
    progress = submitAnswer(progress, q2, correct, 'p1', 3_000).progress;

    expect(() => openQuestion(progress, 4_000)).toThrow(DomainError);
  });
});

describe('resuming', () => {
  it('keeps the original timer when the question is opened again', () => {
    const first = openQuestion(createProgress('t1', game), 1_000);
    const again = openQuestion(first, 20_000);

    expect(again.openedAtActiveMs).toBe(1_000);
  });

  it('keeps answered questions and points while the team is away', () => {
    let progress = openQuestion(createProgress('t1', game), 0);
    progress = submitAnswer(progress, q1, correct, 'p1', 3_000).progress;

    expect(progress.records).toHaveLength(1);
    expect(progressPoints(progress)).toBe(145);
  });
});

describe('answering', () => {
  it('scores a correct answer with the speed bonus', () => {
    const opened = openQuestion(createProgress('t1', game), 10_000);
    const { record } = submitAnswer(opened, q1, correct, 'p1', 25_000);

    expect(record).toMatchObject({
      outcome: 'ANSWERED',
      isCorrect: true,
      points: 125,
      submittedBy: 'p1',
    });
  });

  it('records a wrong answer with 0 points', () => {
    const opened = openQuestion(createProgress('t1', game), 0);
    const { record } = submitAnswer(opened, q1, wrong, 'p1', 1_000);

    expect(record).toMatchObject({ outcome: 'ANSWERED', isCorrect: false, points: 0 });
  });

  it('turns a late answer into an expired question', () => {
    const opened = openQuestion(createProgress('t1', game), 0);
    const { record, progress } = submitAnswer(opened, q1, correct, 'p1', 30_000);

    expect(record).toMatchObject({ outcome: 'EXPIRED', points: 0, submittedBy: null });
    expect(progress.records).toHaveLength(1);
  });

  it('rejects answers to unopened or wrong questions', () => {
    const fresh = createProgress('t1', game);

    expect(() => submitAnswer(fresh, q1, correct, 'p1', 0)).toThrow(DomainError);
    expect(() => submitAnswer(openQuestion(fresh, 0), q2, correct, 'p1', 1)).toThrow(DomainError);
  });

  it('does not allow answering the same question twice', () => {
    let progress = openQuestion(createProgress('t1', game), 0);
    progress = submitAnswer(progress, q1, correct, 'p1', 1_000).progress;

    expect(() => submitAnswer(progress, q1, correct, 'p2', 2_000)).toThrow(DomainError);
  });
});

describe('expiry', () => {
  it('expires only after the deadline', () => {
    const opened = openQuestion(createProgress('t1', game), 0);

    expect(expireIfDue(opened, q1, 29_999)).toBeNull();
    expect(expireIfDue(opened, q1, 30_000)?.record.outcome).toBe('EXPIRED');
  });

  it('ignores progress without an open question', () => {
    expect(expireIfDue(createProgress('t1', game), q1, 99_000)).toBeNull();
  });

  it('closes an open question with 0 points when the session ends', () => {
    const opened = openQuestion(createProgress('t1', game), 0);
    const closed = closeOpenQuestion(opened, 10_000);

    expect(closed?.record).toMatchObject({
      outcome: 'EXPIRED',
      points: 0,
      resolvedAtActiveMs: 10_000,
    });
    expect(closeOpenQuestion(createProgress('t1', game), 10_000)).toBeNull();
  });
});

describe('lastScoredAtActiveMs', () => {
  it('returns the time of the latest scoring answer', () => {
    let progress = openQuestion(createProgress('t1', game), 0);
    expect(lastScoredAtActiveMs(progress)).toBeNull();

    progress = submitAnswer(progress, q1, correct, 'p1', 4_000).progress;
    progress = openQuestion(progress, 5_000);
    progress = submitAnswer(progress, q2, wrong, 'p1', 9_000).progress;

    expect(lastScoredAtActiveMs(progress)).toBe(4_000);
  });
});

describe('hints', () => {
  const riddle: ChoiceQuestion = { ...question('r1'), hints: ['one', 'two', 'three'] };
  const riddleGame: Game = {
    id: 'g2',
    type: 'hint-quiz',
    title: 'Riddles',
    questions: [riddle, question('r2')],
  };

  it('counts revealed hints but never more than the question has', () => {
    let progress = openQuestion(createProgress('t1', riddleGame), 0);
    progress = revealHint(progress, riddle);
    progress = revealHint(progress, riddle);
    progress = revealHint(progress, riddle);

    expect(progress.extraHints).toBe(2);
  });

  it('lowers the points of the answer and starts the next question without hints', () => {
    let progress = openQuestion(createProgress('t1', riddleGame), 0);
    progress = revealHint(progress, riddle);

    const resolution = submitAnswer(progress, riddle, correct, 'p1', 1_000);

    expect(resolution.record.basePoints).toBe(67);
    expect(resolution.progress.extraHints).toBe(0);
  });

  it('needs an open question that has hints', () => {
    const closed = createProgress('t1', riddleGame);
    expect(() => revealHint(closed, riddle)).toThrow(DomainError);

    const plain = openQuestion(createProgress('t1', game), 0);
    expect(() => revealHint(plain, q1)).toThrow(DomainError);
  });
});

describe('trailingCorrect', () => {
  it('counts the correct answers at the end and resets on a miss', () => {
    let progress = openQuestion(createProgress('t1', game), 0);
    expect(trailingCorrect(progress)).toBe(0);

    progress = submitAnswer(progress, q1, correct, 'p1', 1000).progress;
    expect(trailingCorrect(progress)).toBe(1);

    progress = openQuestion(progress, 2000);
    progress = submitAnswer(progress, q2, wrong, 'p1', 3000).progress;
    expect(trailingCorrect(progress)).toBe(0);
  });
});
