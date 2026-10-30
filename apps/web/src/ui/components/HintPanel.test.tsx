import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HintPanel } from './HintPanel';

describe('HintPanel', () => {
  it('shows the revealed hints and what the next one costs', () => {
    render(<HintPanel hints={['Prvá']} total={4} disabled={false} onReveal={vi.fn()} />);

    expect(screen.getByText('Prvá')).toBeInTheDocument();
    expect(screen.getByText('Nápoveda 1 z 4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ďalšia nápoveda (−25 b)' })).toBeInTheDocument();
  });

  it('lists the newest hint first', () => {
    render(
      <HintPanel
        hints={['Prvá', 'Druhá', 'Tretia']}
        total={4}
        disabled={false}
        onReveal={vi.fn()}
      />,
    );

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Nápoveda 3 z 4Tretia',
      'Nápoveda 2 z 4Druhá',
      'Nápoveda 1 z 4Prvá',
    ]);
  });

  it('asks for the next hint', () => {
    const onReveal = vi.fn();
    render(<HintPanel hints={['Prvá']} total={3} disabled={false} onReveal={onReveal} />);

    fireEvent.click(screen.getByRole('button', { name: /Ďalšia nápoveda/ }));

    expect(onReveal).toHaveBeenCalledOnce();
  });

  it('offers nothing more once every hint is shown', () => {
    render(<HintPanel hints={['A', 'B']} total={2} disabled={false} onReveal={vi.fn()} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('cannot be used while answers are blocked', () => {
    render(<HintPanel hints={['A']} total={3} disabled onReveal={vi.fn()} />);

    expect(screen.getByRole('button', { name: /Ďalšia nápoveda/ })).toBeDisabled();
  });
});
