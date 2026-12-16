import { useEffect, useRef, useState, type ReactNode } from 'react';
import { sk } from '../../i18n/sk';
import { TeamAvatar } from './TeamAvatar';
import styles from './AvatarMenu.module.css';

/** The team picture doubles as the entry to rarely used options, so they need no screen space. */
export function AvatarMenu({ avatar, children }: { avatar: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === 'Escape') setOpen(false);
      } else if (!root.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className={styles.root} ref={root}>
      <button
        type="button"
        className={styles.trigger}
        aria-label={sk.dashboard.menu}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <TeamAvatar avatar={avatar} />
        <span className={styles.dots} aria-hidden="true">
          ⋯
        </span>
      </button>
      {open && <div className={styles.panel}>{children}</div>}
    </div>
  );
}
