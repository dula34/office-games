import { describe, expect, it } from 'vitest';
import { languageLabel } from './languages';

describe('languageLabel', () => {
  it('names the supported languages', () => {
    expect(languageLabel('js')).toBe('JavaScript');
    expect(languageLabel('ts')).toBe('TypeScript');
    expect(languageLabel('python')).toBe('Python');
    expect(languageLabel('java')).toBe('Java');
    expect(languageLabel('csharp')).toBe('C# (.NET)');
  });

  it('shows nothing for a missing or unknown language', () => {
    expect(languageLabel(undefined)).toBeNull();
    expect(languageLabel('')).toBeNull();
    expect(languageLabel('brainfuck')).toBeNull();
  });
});
