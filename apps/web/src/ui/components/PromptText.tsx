import { CodeHighlight } from './CodeHighlight';
import { LanguageCaption } from './LanguageCaption';
import styles from './PromptText.module.css';

const EMOJI = /(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*)/gu;
const CODE_FENCE = /```(\w*)\n([\s\S]*?)\n?```/g;

interface Part {
  text: string;
  emoji: boolean;
}

type Block = { kind: 'text'; text: string } | { kind: 'code'; text: string; language: string };

/** Splits a prompt into plain text and emoji so emoji can be shown large enough to read. */
export function splitPrompt(prompt: string): Part[] {
  return prompt
    .split(EMOJI)
    .filter((text) => text !== '')
    .map((text) => ({ text, emoji: /^\p{Extended_Pictographic}/u.test(text) }));
}

/** Separates fenced code blocks (```js ... ```) from the surrounding text. */
export function splitBlocks(prompt: string): Block[] {
  const blocks: Block[] = [];
  let cursor = 0;
  for (const match of prompt.matchAll(CODE_FENCE)) {
    const start = match.index ?? 0;
    const before = prompt.slice(cursor, start).trim();
    if (before) blocks.push({ kind: 'text', text: before });
    blocks.push({ kind: 'code', language: match[1] ?? '', text: match[2] ?? '' });
    cursor = start + match[0].length;
  }
  const rest = prompt.slice(cursor).trim();
  if (rest) blocks.push({ kind: 'text', text: rest });
  return blocks;
}

interface PromptTextProps {
  text: string;
  /** Leaves code blocks out (used where space is tight, e.g. next to the correct answer). */
  withoutCode?: boolean;
}

export function PromptText({ text, withoutCode = false }: PromptTextProps) {
  const blocks = splitBlocks(text);
  return (
    <>
      {blocks.map((block, blockIndex) =>
        block.kind === 'code' ? (
          withoutCode ? null : (
            <span key={blockIndex} className={styles.listing}>
              <LanguageCaption language={block.language} />
              <pre className={styles.code} data-language={block.language}>
                <code>
                  <CodeHighlight code={block.text} language={block.language} />
                </code>
              </pre>
            </span>
          )
        ) : (
          <Text key={blockIndex} text={block.text} />
        ),
      )}
    </>
  );
}

function Text({ text }: { text: string }) {
  const parts = splitPrompt(text);
  const firstEmoji = parts.findIndex((part) => part.emoji);
  const before = firstEmoji > 0 ? parts[firstEmoji - 1]?.text.trimEnd() : '';
  // A question followed by its emoji puzzle reads best with the emoji on their own line.
  const breakBeforeEmoji = firstEmoji > 0 && /[?:]$/.test(before ?? '');

  return (
    <span className={styles.text}>
      {parts.map((part, index) => (
        <span key={index}>
          {index === firstEmoji && breakBeforeEmoji && <br />}
          {part.emoji ? (
            <span className={styles.emoji} aria-label={part.text} role="img">
              {part.text}
            </span>
          ) : (
            part.text
          )}
        </span>
      ))}
    </span>
  );
}
