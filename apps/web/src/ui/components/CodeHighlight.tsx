import { tokenizeCode } from './codeTokenizer';
import styles from './CodeHighlight.module.css';

interface CodeHighlightProps {
  code: string;
  language?: string;
}

/** Renders syntax-highlighted code spans without altering the underlying text. */
export function CodeHighlight({ code, language }: CodeHighlightProps) {
  const tokens = tokenizeCode(code, language);
  return (
    <>
      {tokens.map((token, index) =>
        token.kind === 'plain' ? (
          token.text
        ) : (
          <span key={index} className={styles[token.kind]}>
            {token.text}
          </span>
        ),
      )}
    </>
  );
}
