import type { FinalStatsView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { highlightText } from '../history/historyFormat';
import { Card } from './Card';
import styles from './FinalePanel.module.css';

/** The closing statistics shown on the big screen once the game is over. */
export function FinalePanel({ finale }: { finale: FinalStatsView }) {
  return (
    <Card className={styles.panel}>
      <h2 className={styles.title}>{sk.display.finale.title}</h2>
      <p className={styles.summary}>{sk.history.answers(finale.answered, finale.accuracyPct)}</p>
      <ul className={styles.list}>
        {finale.highlights.map((highlight, index) => (
          <li key={index}>{highlightText(highlight)}</li>
        ))}
      </ul>
    </Card>
  );
}
