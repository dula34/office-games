import { describe, expect, it } from 'vitest';
import { isThemeMode, resolveTheme } from './themeMode';

describe('resolveTheme', () => {
  it('follows the OS preference in auto mode', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
  });

  it('ignores the OS preference for explicit modes', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('isThemeMode', () => {
  it('accepts known modes only', () => {
    expect(isThemeMode('auto')).toBe(true);
    expect(isThemeMode('blue')).toBe(false);
    expect(isThemeMode(null)).toBe(false);
  });
});
