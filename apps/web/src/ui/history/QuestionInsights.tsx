import type { QuestionInsightsView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { QuestionTable } from './QuestionTable';
import styles from './History.module.css';

const LIMIT = 10;
const MIN_ATTEMPTS = 3;

/** Hardest and easiest questions over every stored game; shows what to rework in the content. */
export function QuestionInsights({ insights }: { insights: QuestionInsightsView }) {
  const enough = insights.questions.filter((question) => question.attempts >= MIN_ATTEMPTS);
  if (enough.length === 0) return <p>{sk.history.insights.none}</p>;
  const hardest = enough.slice(0, LIMIT);
  const easiest = enough.slice(-LIMIT).reverse();

  return (
    <>
      <p className={styles.note}>
        {sk.history.insights.summary(insights.sessions, insights.attempts)}{' '}
        {sk.history.insights.minAttempts}
      </p>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{sk.history.insights.hardest}</h2>
        <QuestionTable questions={hardest} />
      </section>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{sk.history.insights.easiest}</h2>
        <QuestionTable questions={easiest} />
      </section>
    </>
  );
}
