import { sk } from '../../i18n/sk';
import { CodeHighlight } from './CodeHighlight';
import { LanguageCaption } from './LanguageCaption';
import styles from './LineAnswer.module.css';

interface LineAnswerProps {
  lines: string[];
  language?: string;
  picked: number | null;
  disabled: boolean;
  onPick: (index: number) => void;
}

/** A code listing in which every line can be tapped. */
export function LineAnswer({ lines, language, picked, disabled, onPick }: LineAnswerProps) {
  return (
    <div className={styles.wrap}>
      <p className={styles.hint}>{sk.game.lineHint}</p>
      <LanguageCaption language={language} />
      <div className={styles.code} role="radiogroup" aria-label={sk.game.lineHint}>
        {lines.map((line, index) => (
          <button
            key={index}
            type="button"
            role="radio"
            aria-checked={picked === index}
            aria-label={`${sk.game.lineNumber(index + 1)}: ${line}`}
            disabled={disabled}
            className={picked === index ? styles.picked : styles.line}
            onClick={() => onPick(index)}
          >
            <span className={styles.number}>{index + 1}</span>
            <code className={styles.source}>
              {line ? <CodeHighlight code={line} language={language} /> : ' '}
            </code>
          </button>
        ))}
      </div>
    </div>
  );
}
