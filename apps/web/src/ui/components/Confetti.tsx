import styles from './Confetti.module.css';

const PIECES = 28;

/** A one-off burst of paper pieces; pure CSS, ignored by screen readers and by reduced motion. */
export function Confetti() {
  return (
    <div className={styles.burst} aria-hidden="true">
      {Array.from({ length: PIECES }, (_, index) => (
        <span
          key={index}
          className={styles.piece}
          style={{
            left: `${(index * 37) % 100}%`,
            animationDelay: `${(index % 7) * 70}ms`,
            animationDuration: `${1400 + ((index * 53) % 900)}ms`,
            background: `hsl(${(index * 47) % 360} 85% 60%)`,
          }}
        />
      ))}
    </div>
  );
}
