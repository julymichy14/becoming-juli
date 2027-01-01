/** The sections of the journal, in the order of their tabs. */
export const sections = ['today', 'habits', 'wallet', 'growth', 'journal', 'settings'] as const;
export type Section = (typeof sections)[number];

// Pages that belong to a section with another name
const belongsTo: Record<string, Section> = { focus: 'today', breaks: 'today', apps: 'settings', connect: 'settings' };

/** Which section a page belongs to: "/habits/new" is in "habits", and "/breaks" is in "today". */
export function sectionOf(pathname: string): Section {
  const first = pathname.split('/')[1] ?? '';
  return sections.find((section) => section === first) ?? belongsTo[first] ?? 'today';
}
