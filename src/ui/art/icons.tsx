import type { ReactElement } from 'react';

const Icon = ({ children }: { children: ReactElement | ReactElement[] }) => (
  <svg viewBox="0 0 24 24">{children}</svg>
);
const line = { fill: 'none' } as const;

export const ICONS = {
  back: (
    <Icon>
      <path {...line} d="M14.500 4.500L7 12l7.500 7.500" />
    </Icon>
  ),
  next: (
    <Icon>
      <path {...line} d="M9.500 4.500L17 12l-7.500 7.500" />
    </Icon>
  ),
  thorn: (
    <Icon>
      <path d="M2.500 8.500L21.500 12 2.500 15.500Q5 12 2.500 8.500z" />
    </Icon>
  ),
  pea: (
    <Icon>
      <circle cx="12" cy="12" r="8" />
    </Icon>
  ),
  attack: (
    <Icon>
      <circle key="a" cx="12" cy="12" r="5" />
      <path
        key="b"
        {...line}
        d="M12 1.6v3.2M12 19.2v3.2M1.6 12h3.2M19.2 12h3.2M4.6 4.6l2.3 2.3M17.1 17.1l2.3 2.3M19.4 4.6l-2.3 2.3M6.9 17.1l-2.3 2.3"
      />
    </Icon>
  ),
  happy: (
    <Icon>
      <circle key="a" cx="12" cy="12" r="9.4" />
      <path
        key="b"
        {...line}
        className="icon-detail"
        d="M7 10.4q1.4-2 2.8 0M14.2 10.4q1.4-2 2.8 0M7.2 14q4.8 5 9.6 0"
      />
    </Icon>
  ),
  hurt: (
    <Icon>
      <path d="M12 1.8l2.7 5.4 5.7-1.6-1.8 5.5 4 4-5.8.8-.7 5.8L12 18l-4.2 3.7-.6-5.8-5.8-.8 4-4-1.8-5.5 5.7 1.6z" />
    </Icon>
  ),
  plant: (
    <Icon>
      <path key="a" {...line} d="M12 21.6V11.4" />
      <path
        key="b"
        d="M12 12.6C12 7 8 4.6 2.6 4.8 2.6 10.2 6 13 12 12.6zM12 10.4c0-4.4 3.2-7 8.6-6.8.2 4.8-2.8 7.4-8.6 6.8z"
      />
    </Icon>
  ),
  water: (
    <Icon>
      <path d="M12 2.2c4 5 6.6 8.2 6.6 12a6.6 6.6 0 0 1-13.2 0c0-3.8 2.6-7 6.6-12z" />
    </Icon>
  ),
  land: (
    <Icon>
      <path key="a" d="M2.6 18.6q4-7.4 9.4-7.4t9.4 7.4z" />
      <path
        key="b"
        d="M12 11V4.4M12 6.6q-3.6.2-4.4-3 3.6-.2 4.4 3zM12 5.6q3.2 0 4-2.8-3.2-.2-4 2.8z"
      />
    </Icon>
  ),
  soundOn: (
    <Icon>
      <path key="a" d="M3.5 9.2v5.6h3.7l5.3 4.500V4.700L7.200 9.200Z" />
      <path key="b" {...line} strokeWidth="2.200" d="M15.500 9q2 3 0 6M18.300 6.500q4 5.500 0 11" />
    </Icon>
  ),
  soundOff: (
    <Icon>
      <path key="a" d="M3.500 9.200v5.600h3.700l5.300 4.500V4.700L7.200 9.200Z" />
      <path key="b" {...line} strokeWidth="2.400" d="M16 9.300l5 5.400M21 9.300l-5 5.400" />
    </Icon>
  ),
};

export type IconName = keyof typeof ICONS;
