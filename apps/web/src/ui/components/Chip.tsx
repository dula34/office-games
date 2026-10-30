import type { ReactNode } from 'react';
import styles from './Chip.module.css';

export type ChipTone = 'ok' | 'warn' | 'muted';

export function Chip({ tone, children }: { tone: ChipTone; children: ReactNode }) {
  return <span className={`${styles.chip} ${styles[tone]}`}>{children}</span>;
}
