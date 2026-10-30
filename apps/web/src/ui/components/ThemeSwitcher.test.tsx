import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeSwitcher } from './ThemeSwitcher';
import { useThemeStore } from '../../theme/themeStore';

describe('ThemeSwitcher', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.setState({ mode: 'auto' });
  });

  it('applies and stores the chosen theme', () => {
    render(<ThemeSwitcher />);

    fireEvent.click(screen.getByRole('button', { name: 'Svetlá' }));

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('office-games-theme')).toBe('light');
    expect(screen.getByRole('button', { name: 'Svetlá' })).toHaveAttribute('aria-pressed', 'true');
  });
});
