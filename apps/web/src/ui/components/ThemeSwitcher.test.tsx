import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeSwitcher } from './ThemeSwitcher';
import { useThemeStore } from '../../theme/themeStore';

describe('ThemeSwitcher', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.setState({ mode: 'auto' });
  });

  it('steps through light, dark and back to auto, storing the choice', () => {
    render(<ThemeSwitcher />);
    const button = () => screen.getByRole('button', { name: /^Téma:/ });

    fireEvent.click(button());
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('office-games-theme')).toBe('light');
    expect(button()).toHaveAccessibleName('Téma: Svetlá. Prepnúť na: Tmavá');

    fireEvent.click(button());
    expect(document.documentElement.dataset.theme).toBe('dark');

    fireEvent.click(button());
    expect(localStorage.getItem('office-games-theme')).toBe('auto');
  });
});
