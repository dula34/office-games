import { languageLabel } from '../../i18n/languages';
import styles from './LanguageCaption.module.css';

/** A quiet caption above a code listing naming its language; renders nothing for an unknown one. */
export function LanguageCaption({ language }: { language: string | undefined }) {
  const label = languageLabel(language);
  return label ? <span className={styles.caption}>{label}</span> : null;
}
