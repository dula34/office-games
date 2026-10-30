import type { ReactNode } from 'react';
import styles from './Screen.module.css';

interface ScreenProps {
  children: ReactNode;
  /** Fits exactly into the viewport (no page scrolling); content shrinks instead of overflowing. */
  fit?: boolean;
}

export function Screen({ children, fit = false }: ScreenProps) {
  return <main className={fit ? `${styles.screen} ${styles.fit}` : styles.screen}>{children}</main>;
}
