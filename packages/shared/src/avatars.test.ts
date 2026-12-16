import { describe, expect, it } from 'vitest';
import { TEAM_AVATARS, pickAvatar } from './avatars.js';

describe('pickAvatar', () => {
  it('uses the preferred avatar while it is free', () => {
    expect(pickAvatar(['fox'], 'owl')).toBe('owl');
  });

  it('falls back to the first free avatar when the choice is taken or unknown', () => {
    expect(pickAvatar(['fox'], 'fox')).toBe('wolf');
    expect(pickAvatar([], 'not-an-avatar')).toBe('fox');
  });

  it('reuses avatars only when every one is taken', () => {
    expect(TEAM_AVATARS).toContain(pickAvatar([...TEAM_AVATARS]));
  });
});
