const paths = {
  today:
    'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4',
  habits:
    'M12 21v-9M12 13C7 13 4.5 10 4.5 5.5 9.5 5.5 12 8 12 13ZM12 16c0-4 2.5-6.5 7.5-6.5 0 4.5-2.5 6.5-7.5 6.5Z',
  wallet:
    'M4 8.5A2.5 2.5 0 0 1 6.5 6H18v3M6 9h12.5a2 2 0 0 1 2 2v6.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2ZM16.5 14.3h.01',
  growth: 'M4 20h16M7 20v-5M12 20V10M17 20V5',
  journal: 'M6 4h11a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 17 20H6ZM6 4v16M10 9h5M10 13h3',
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
