import styles from './PromptText.module.css';

const EMOJI = /(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*)/gu;

interface Part {
  text: string;
  emoji: boolean;
}

/** Splits a prompt into plain text and emoji so emoji can be shown large enough to read. */
export function splitPrompt(prompt: string): Part[] {
  return prompt
    .split(EMOJI)
    .filter((text) => text !== '')
    .map((text) => ({ text, emoji: /^\p{Extended_Pictographic}/u.test(text) }));
}

export function PromptText({ text }: { text: string }) {
  const parts = splitPrompt(text);
  const firstEmoji = parts.findIndex((part) => part.emoji);
  const before = firstEmoji > 0 ? parts[firstEmoji - 1]?.text.trimEnd() : '';
  // A question followed by its emoji puzzle reads best with the emoji on their own line.
  const breakBeforeEmoji = firstEmoji > 0 && /[?:]$/.test(before ?? '');

  return (
    <>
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
    </>
  );
}
