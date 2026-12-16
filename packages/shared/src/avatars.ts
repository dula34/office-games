/** Picture keys a team can wear; the web client maps each key to its artwork. */
export const TEAM_AVATARS = [
  'fox',
  'wolf',
  'bear',
  'lion',
  'tiger',
  'panda',
  'owl',
  'eagle',
  'shark',
  'dolphin',
  'octopus',
  'dragon',
  'unicorn',
  'penguin',
  'frog',
  'rhino',
] as const;

export type TeamAvatar = (typeof TEAM_AVATARS)[number];

export function isTeamAvatar(value: unknown): value is TeamAvatar {
  return typeof value === 'string' && (TEAM_AVATARS as readonly string[]).includes(value);
}

/** The preferred avatar when it is free, otherwise the first free one (reused only when all are taken). */
export function pickAvatar(taken: readonly string[], preferred?: string): TeamAvatar {
  if (isTeamAvatar(preferred) && !taken.includes(preferred)) return preferred;
  return (
    TEAM_AVATARS.find((avatar) => !taken.includes(avatar)) ??
    (TEAM_AVATARS[taken.length % TEAM_AVATARS.length] as TeamAvatar)
  );
}
