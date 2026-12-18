import type { QuestionStatView } from '@office-games/shared';
import { QuestionCard } from './QuestionCard';
import styles from './History.module.css';

/** Questions with how often they were solved; the order is the caller's. */
export function QuestionTable({ questions }: { questions: QuestionStatView[] }) {
  return (
    <ul className={styles.questionList}>
      {questions.map((question) => (
        <QuestionCard key={question.questionId} question={question} />
      ))}
    </ul>
  );
}
