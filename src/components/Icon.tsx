const paths = {
  today:
    'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM12 9c-2.5-2-2.5-5 0-6 2.5 1 2.5 4 0 6ZM15 12c2-2.5 5-2.5 6 0-1 2.5-4 2.5-6 0ZM12 15c2.5 2 2.5 5 0 6-2.5-1-2.5-4 0-6ZM9 12c-2 2.5-5 2.5-6 0 1-2.5 4-2.5 6 0Z',
  habits: 'M12 21v-9M12 13C7 13 4.5 10 4.5 5.5 9.5 5.5 12 8 12 13ZM12 16c0-4 2.5-6.5 7.5-6.5 0 4.5-2.5 6.5-7.5 6.5Z',
  wallet: 'M4 7h16v3.5a1.8 1.8 0 0 0 0 3.5v3.5H4V14a1.8 1.8 0 0 0 0-3.5ZM14.5 7v2M14.5 11.2v2M14.5 15.4v2',
  growth: 'M12 7C10 5 7 4.5 4 5v13c3-.5 6 0 8 2 2-2 5-2.5 8-2V5c-3-.5-6 0-8 2ZM12 7v13',
  journal: 'M6 4h11a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 17 20H6ZM6 4v16M10 9h5M10 13h3',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5.500M12 7.500v.1',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
};

export type IconName = keyof typeof paths;

/** Decorative: always pair it with a visible or hidden text label. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="23"
      height="23"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
