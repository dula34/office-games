import { describe, expect, it } from 'vitest';
import { tokenizeCode } from './codeTokenizer';

describe('tokenizeCode', () => {
  it('round-trips arbitrary code without losing or altering characters', () => {
    const samples: [string, string][] = [
      ['js', `const x = "ahoj \\"svet\\""; // comment\nconsole.log(x, 42);`],
      ['python', `def count_even(nums):\n    # comment\n    return len([n for n in nums if n % 2 == 0])`],
      ['sql', `SELECT name, COUNT(*) FROM orders WHERE amount > 10 GROUP BY name;`],
      ['css', `.button { color: white; background-color: #0a84ff; padding: 8px 16px; }`],
      ['csharp', `public async Task<string> LoadAsync() { return await client.GetStringAsync("https://x"); }`],
    ];

    for (const [lang, code] of samples) {
      const tokens = tokenizeCode(code, lang);
      expect(tokens.map((t) => t.text).join('')).toBe(code);
    }
  });

  it('classifies keywords, strings, numbers, comments and types', () => {
    const tokens = tokenizeCode(`const user: User = 'Eva'; // ok 42`, 'ts');
    expect(tokens).toEqual(
      expect.arrayContaining([
        { kind: 'keyword', text: 'const' },
        { kind: 'type', text: 'User' },
        { kind: 'string', text: "'Eva'" },
        { kind: 'comment', text: '// ok 42' },
      ]),
    );
  });

  it('returns plain text for unknown languages', () => {
    expect(tokenizeCode('hello world', 'unknown')).toEqual([
      { kind: 'plain', text: 'hello world' },
    ]);
  });
});
