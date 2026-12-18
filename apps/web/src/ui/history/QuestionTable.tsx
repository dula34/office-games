import type { QuestionStatView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import styles from './History.module.css';

/** Questions with how often they were solved; the order is the caller's. */
export function QuestionTable({ questions }: { questions: QuestionStatView[] }) {
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{sk.history.columns.question}</th>
            <th>{sk.history.columns.game}</th>
            <th className={styles.num}>{sk.history.columns.attempts}</th>
            <th className={styles.num}>{sk.history.columns.success}</th>
          </tr>
        </thead>
        <tbody>
          {questions.map((question) => (
            <tr key={question.questionId}>
              <td className={styles.prompt}>{question.prompt}</td>
              <td>{question.gameTitle}</td>
              <td className={styles.num}>{question.attempts}</td>
              <td className={styles.num}>{question.correctPct} %</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
