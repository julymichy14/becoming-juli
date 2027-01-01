import { isOpen, pageAbove, pagesIn, sectionOf } from './sections';

test.each([
  ['/growth/year/2026/statistics', '/growth/year/2026'],
  ['/growth/month/2026-12', '/growth/year/2026'],
  ['/growth/year/2026', '/growth'],
  ['/growth/2026-12-21', '/growth'],
  ['/growth/habit/a', '/growth'],
  ['/habits/new', '/habits'],
  ['/journal/key', '/journal'],
  ['/color', '/today'],
  ['/focus/a/2026-12-31', '/today'],
  ['/connect', '/settings'],
  ['/settings', '/today'],
])('%s goes back to %s', (page, above) => {
  expect(pageAbove(page)?.to).toBe(above);
});

test.each(['/today', '/habits', '/wallet', '/growth', '/journal'])(
  '%s is the top, so it has no back button',
  (page) => {
    expect(pageAbove(page)).toBeUndefined();
  },
);

test.each([
  ['/growth', 'Letters'],
  ['/growth/month/2020-05', 'Month'],
  ['/growth/year/2020', 'Year'],
  ['/growth/year/2020/statistics', 'Statistics'],
  ['/growth/milestones', 'Milestones'],
])('%s marks only %s in the menu', (page, name) => {
  const open = pagesIn('growth', '2027-01-31').filter((entry) => isOpen(entry, page));
  expect(open.map((entry) => entry.name)).toEqual([name]);
});

test('looking back belongs to My day, in Today', () => {
  expect(sectionOf('/day/evening')).toBe('today');
  expect(pageAbove('/day/evening')).toEqual({ to: '/day', name: 'My day' });
  expect(pageAbove('/day')).toEqual({ to: '/today', name: 'Today' });
});
