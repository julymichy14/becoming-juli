/** The sections of the journal, in the order of their tabs. */
export const sections = ['today', 'habits', 'wallet', 'growth', 'journal', 'settings'] as const;
export type Section = (typeof sections)[number];

// Pages that belong to a section with another name
const belongsTo: Record<string, Section> = {
  focus: 'today',
  breaks: 'today',
  color: 'today',
  day: 'today',
  apps: 'settings',
  connect: 'settings',
};

/** Which section a page belongs to: "/habits/new" is in "habits", and "/breaks" is in "today". */
export function sectionOf(pathname: string): Section {
  const first = pathname.split('/')[1] ?? '';
  return sections.find((section) => section === first) ?? belongsTo[first] ?? 'today';
}

const names: Record<Section, string> = {
  today: 'Today',
  habits: 'Habits',
  wallet: 'Wallet',
  growth: 'Growth',
  journal: 'Journal',
  settings: 'Settings',
};

/** The page one step higher, for the back button. The first page of a section has none. */
export function pageAbove(pathname: string): { to: string; name: string } | undefined {
  const section = sectionOf(pathname);
  const home = `/${section}`;
  const statistics = /^\/growth\/year\/(\d{4})\/statistics$/.exec(pathname);
  const month = /^\/growth\/month\/(\d{4})-\d\d$/.exec(pathname);
  const year = statistics?.[1] ?? month?.[1];
  if (year) return { to: `/growth/year/${year}`, name: `${year} in bloom` };
  if (pathname.startsWith('/day/')) return { to: '/day', name: 'My day' };
  if (pathname === '/settings') return { to: '/today', name: names.today };
  return pathname === home ? undefined : { to: home, name: names[section] };
}

/** The pages inside a section, for the small menu at its top. `today` is like "2027-01-31". */
export function pagesIn(section: Section, today: string): { to: string; name: string; begins?: string }[] {
  const year = today.slice(0, 4);
  switch (section) {
    case 'today':
      return [
        { to: '/today', name: 'Today' },
        { to: '/day', name: 'My day', begins: '/day/' },
        { to: '/color', name: 'Year in Color' },
        { to: '/breaks', name: 'Breaks' },
        { to: '/church', name: 'Church' },
      ];
    case 'growth':
      return [
        { to: '/growth', name: 'Letters' },
        { to: `/growth/month/${today.slice(0, 7)}`, name: 'Month', begins: '/growth/month/' },
        { to: `/growth/year/${year}`, name: 'Year', begins: '/growth/year/' },
        { to: `/growth/year/${year}/statistics`, name: 'Statistics' },
        { to: '/growth/milestones', name: 'Milestones' },
      ];
    case 'settings':
      return [
        { to: '/settings', name: 'Settings' },
        { to: '/apps', name: 'Your apps' },
        { to: '/connect', name: 'Connect iPhone' },
      ];
    default:
      return []; // one page needs no menu
  }
}

/** Which page of the menu is open, also when it shows another month or year. */
export function isOpen({ to, begins }: { to: string; begins?: string }, pathname: string) {
  if (pathname.endsWith('/statistics')) return to.endsWith('/statistics');
  return pathname === to || (begins !== undefined && pathname.startsWith(begins));
}
