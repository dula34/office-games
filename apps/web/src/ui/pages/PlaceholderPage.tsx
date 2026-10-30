import { ThemeSwitcher } from '../components/ThemeSwitcher';
import styles from './PlaceholderPage.module.css';

interface PlaceholderPageProps {
  title: string;
  subtitle: string;
}

export function PlaceholderPage({ title, subtitle }: PlaceholderPageProps) {
  return (
    <main className={styles.page}>
      <span className={styles.brand}>Office Games</span>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.subtitle}>{subtitle}</p>
      <ThemeSwitcher />
    </main>
  );
}
