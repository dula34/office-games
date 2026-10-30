import { formatClock } from '../../hooks/useCountdown';
import { ProgressBar } from './ProgressBar';
import styles from './QuestionTimer.module.css';

interface QuestionTimerProps {
  remainingMs: number;
  limitSec: number;
}

export function QuestionTimer({ remainingMs, limitSec }: QuestionTimerProps) {
  return (
    <div className={styles.timer}>
      <ProgressBar thick label="Čas na otázku" value={remainingMs / (limitSec * 1000)} />
      <span className={styles.clock}>{formatClock(remainingMs)}</span>
    </div>
  );
}
