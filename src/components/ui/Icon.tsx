import { cn } from '../../lib/cn';

export type IconName =
  | 'arrow' | 'leaf' | 'search' | 'menu' | 'close' | 'book' | 'plus' | 'check' | 'bowl'
  | 'grid' | 'inbox' | 'flag' | 'clock' | 'users' | 'copy' | 'settings';

const PATHS: Record<IconName, string> = {
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  leaf: 'M20 4C7 2 2 9 5 16s16 4 15-12ZM5 20 16 9M9 15V9m0 6h6',
  search: 'm16 16 5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'm6 6 12 12M6 18 18 6',
  book: 'M12 5C8 2 3 4 3 4v15s5-2 9 1c4-3 9-1 9-1V4s-5-2-9 1Zm0 0v15',
  plus: 'M12 4v16M4 12h16',
  check: 'm5 12 4 4L19 6',
  bowl: 'M3 11h18c0 11-18 11-18 0ZM7 21h10M8 3v4m4-5v5m4-4v4',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  inbox: 'M4 4h16l2 12v4H2v-4L4 4Zm-2 12h6l2 3h4l2-3h6',
  flag: 'M5 22V3m0 1c5-5 9 5 15 0v11c-6 5-10-5-15 0',
  clock: 'M12 7v5l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  users: 'M15 21v-3c0-5-12-5-12 0v3m18 0v-3q0-4-4-4M12 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0m4-3a3 3 0 0 1 0 6',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  settings: 'M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1M15 4v4m-8 2v4m10 2v4',
};

export interface IconProps {
  name?: IconName;
  className?: string;
}

/** Icône décorative (aria-hidden). Pour une icône seule dans un bouton, mettre aria-label sur le bouton. */
export function Icon({ name = 'arrow', className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-5 w-5 shrink-0', className)}
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
