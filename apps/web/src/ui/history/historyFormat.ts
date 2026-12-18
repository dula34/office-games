import type { HistoryItemView, QuestionStatView, ReportHighlightView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { formatClock } from '../../hooks/useCountdown';

export function formatDate(ms: number): string {
  if (ms <= 0) return '–';
  return new Date(ms).toLocaleString('sk-SK', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function playedText(item: HistoryItemView): string {
  return sk.history.played(
    formatClock(item.playedMs),
    item.durationMs === null ? null : formatClock(item.durationMs),
  );
}

/** The sentence a highlight is shown as; unknown pieces fall back to a dash. */
export function highlightText(highlight: ReportHighlightView): string {
  const text = sk.history.highlight;
  const team = highlight.teamName ?? '–';
  const player = highlight.playerName ?? '–';
  const detail = highlight.detail ?? '';
  switch (highlight.kind) {
    case 'CLOSE_RACE':
      return text.CLOSE_RACE(team, highlight.value);
    case 'LEAD_CHANGES':
      return text.LEAD_CHANGES(highlight.value);
    case 'LONGEST_STREAK':
      return text.LONGEST_STREAK(team, highlight.value);
    case 'MOST_ACCURATE':
      return text.MOST_ACCURATE(team, highlight.value);
    case 'PERFECT_GAME':
      return text.PERFECT_GAME(team, highlight.detail);
    case 'BIGGEST_SPEED_BONUS':
      return text.BIGGEST_SPEED_BONUS(player, highlight.value);
    case 'BEST_BONUS_RUN':
      return text.BEST_BONUS_RUN(team, highlight.value);
    case 'MVP_PLAYER':
      return text.MVP_PLAYER(player, highlight.value);
    case 'HARDEST_QUESTION':
      return text.HARDEST_QUESTION(detail, highlight.value);
    case 'EASIEST_QUESTION':
      return text.EASIEST_QUESTION(detail, highlight.value);
    case 'MOST_MISSED':
      return text.MOST_MISSED(team, highlight.value);
  }
}

/** The prompt plus the right answer, so questions that share a prompt can be told apart. */
export function questionLabel(question: QuestionStatView): string {
  return question.answerType === 'boolean'
    ? `${question.prompt} (${question.correctAnswer === 'true' ? sk.history.true : sk.history.false})`
    : `${question.prompt} → ${question.correctAnswer}`;
}
