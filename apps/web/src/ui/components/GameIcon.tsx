import type { GameType } from '@office-games/shared';

const PATHS: Record<GameType, string> = {
  'emoji-quiz':
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2M9 9.5h.01M15 9.5h.01',
  'guess-the-logo': 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z',
  'general-knowledge': 'M9.5 9a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1 1-1.1 1.8M12 17h.01',
  'true-or-false': 'M5 12.5l4.5 4.5L19 7.5',
  'guess-the-picture': 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01',
  'music-quiz':
    'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  estimation: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  rebus: 'M5 5h5a2 2 0 1 1 4 0h5v5a2 2 0 1 0 0 4v5H5z',
  'code-quiz': 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  proverbs: 'M4 5h16v11H10l-6 4z',
  'sort-it': 'M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3',
  'match-pairs': 'M5 7h4M15 7h4M5 17h4M15 17h4M9 7l6 10M9 17l6-10',
  'find-the-bug':
    'M10 8h4a3 3 0 0 1 3 3v3a5 5 0 0 1-10 0v-3a3 3 0 0 1 3-3zM12 8V5M5 12H3M21 12h-2M6 18l-2 2M18 18l2 2M7 7L5 5M17 7l2-2',
  'hint-quiz':
    'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  'higher-lower': 'M8 4l-4 5h8zM16 20l4-5h-8zM8 9v11M16 4v11',
  'weird-facts': 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
};

export function GameIcon({ type, size = 22 }: { type: GameType; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[type]} />
    </svg>
  );
}
