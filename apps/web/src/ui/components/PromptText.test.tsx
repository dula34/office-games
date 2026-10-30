import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PromptText, splitBlocks, splitPrompt } from './PromptText';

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

describe('code blocks', () => {
  const prompt = 'Čo vypíše tento kód?\n```js\nconsole.log(1 + "2");\n```';

  it('separates the question from fenced code', () => {
    expect(splitBlocks(prompt)).toEqual([
      { kind: 'text', text: 'Čo vypíše tento kód?' },
      { kind: 'code', language: 'js', text: 'console.log(1 + "2");' },
    ]);
    expect(splitBlocks('Obyčajná otázka')).toEqual([{ kind: 'text', text: 'Obyčajná otázka' }]);
  });

  it('renders code in a monospace block and can leave it out', () => {
    const { container, rerender } = render(
      <p>
        <PromptText text={prompt} />
      </p>,
    );
    expect(container.querySelector('pre code')?.textContent).toBe('console.log(1 + "2");');

    rerender(
      <p>
        <PromptText text={prompt} withoutCode />
      </p>,
    );
    expect(container.querySelector('pre')).toBeNull();
    expect(screen.getByText('Čo vypíše tento kód?')).toBeInTheDocument();
  });

  it('names the language above a code block and stays quiet for an unknown one', () => {
    const { rerender } = render(<PromptText text={'Čo vypíše?\n```csharp\nvar a = 1;\n```'} />);
    expect(screen.getByText('C# (.NET)')).toBeInTheDocument();

    rerender(<PromptText text={'Čo vypíše?\n```\nvar a = 1;\n```'} />);
    expect(screen.queryByText('C# (.NET)')).not.toBeInTheDocument();
  });
});
