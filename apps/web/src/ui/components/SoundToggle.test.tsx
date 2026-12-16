import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSoundStore } from '../../sound/soundStore';
import { SoundToggle } from './SoundToggle';

describe('SoundToggle', () => {
  beforeEach(() => {
    localStorage.clear();
    useSoundStore.setState({ enabled: false });
  });

  it('is off by default and remembers a switch-on', () => {
    render(<SoundToggle />);
    const button = screen.getByRole('button', { name: /Zvuk a vibrácie: Vypnuté/ });
    expect(button).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(button);

    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem('office-games-sound')).toBe('on');
  });
});
