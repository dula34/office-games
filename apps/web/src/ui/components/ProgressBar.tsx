import styles from './ProgressBar.module.css';

interface ProgressBarProps {
  /** 0..1 */
  value: number;
  label: string;
  thick?: boolean;
}

export function ProgressBar({ value, label, thick = false }: ProgressBarProps) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className={thick ? styles.thick : styles.track}
    >
      <div className={styles.fill} style={{ width: `${percent}%` }} />
    </div>
  );
}
