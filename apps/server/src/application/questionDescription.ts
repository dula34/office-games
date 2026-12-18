import type { Question } from '../domain/question.js';

/** The right answer of a question as plain text (booleans stay 'true' or 'false'). */
export function correctAnswerText(question: Question): string {
  switch (question.answerType) {
    case 'choice':
      return question.options[question.correctIndex] ?? '';
    case 'boolean':
      return String(question.correct);
    case 'number':
      return String(question.correct);
    case 'order':
      return question.correctOrder.map((index) => question.options[index]).join(' → ');
    case 'pairs':
      return question.left
        .map((left, i) => `${left} – ${question.right[question.correctMatches[i] ?? 0]}`)
        .join('; ');
    case 'line':
      return (question.lines[question.correctLine] ?? '').trim();
  }
}

/** The options a player picks from; only choice questions have distractors worth listing. */
export function optionTexts(question: Question): string[] {
  return question.answerType === 'choice' ? question.options : [];
}
