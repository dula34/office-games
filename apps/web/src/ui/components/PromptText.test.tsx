import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PromptText, splitPrompt } from './PromptText';

describe('splitPrompt', () => {
  it('separates emoji, including multi-part ones, from text', () => {
    expect(splitPrompt('Čo skrývajú emoji? 🦁👑')).toEqual([
      { text: 'Čo skrývajú emoji? ', emoji: false },
      { text: '🦁', emoji: true },
      { text: '👑', emoji: true },
    ]);
    expect(
      splitPrompt('Rebus: ☀️ + 🧙‍♂️ = ?')
        .filter((part) => part.emoji)
        .map((p) => p.text),
    ).toEqual(['☀️', '🧙‍♂️']);
  });

  it('leaves plain text untouched', () => {
    expect(splitPrompt('Aká je značka zlata?')).toEqual([
      { text: 'Aká je značka zlata?', emoji: false },
    ]);
  });
});

describe('PromptText', () => {
  it('renders emoji as large labelled images', () => {
    render(
      <p>
        <PromptText text="Čo skrývajú emoji? 🦁" />
      </p>,
    );

    expect(screen.getByRole('img', { name: '🦁' })).toBeInTheDocument();
  });
});
