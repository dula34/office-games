import type { ReactNode } from 'react';
import styles from './Screen.module.css';

interface ScreenProps {
  children: ReactNode;
  /** Fits exactly into the viewport (no page scrolling); content shrinks instead of overflowing. */
  fit?: boolean;
  /** Trims paddings and gaps so a question and its answers get as much of the screen as possible. */
  dense?: boolean;
}

export function Screen({ children, fit = false, dense = false }: ScreenProps) {
  const classes = [styles.screen, fit && styles.fit, dense && styles.dense].filter(Boolean);
  return <main className={classes.join(' ')}>{children}</main>;
}
